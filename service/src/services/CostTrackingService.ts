import { MongoClient, Db, Collection } from 'mongodb';
import { v4 as uuidv4 } from 'uuid';

export interface ExecutionRecord {
  id: string;
  userId?: string;
  notebookId: string;
  cellId: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  executionTimeMs: number;
  cost: number;
  status: 'success' | 'error';
  timestamp: number;
  metadata: {
    temperature?: number;
    maxTokens?: number;
    cellType: 'prompt' | 'code';
    outputLength: number;
  };
}

export interface CostSummary {
  totalCost: number;
  totalTokens: number;
  totalExecutions: number;
  avgCostPerExecution: number;
  avgTokensPerExecution: number;
  avgExecutionTime: number;
  modelBreakdown: {
    [model: string]: {
      cost: number;
      tokens: number;
      executions: number;
    };
  };
  dailyUsage: {
    date: string;
    cost: number;
    tokens: number;
    executions: number;
  }[];
}

export class CostTrackingService {
  private db: Db;
  private executionRecordsCollection: Collection<ExecutionRecord>;

  // OpenRouter pricing (per 1M tokens) - approximate rates
  private static readonly MODEL_PRICING = {
    'openai/gpt-4o': { input: 2.5, output: 10.0 },
    'openai/gpt-4o-mini': { input: 0.15, output: 0.6 },
    'openai/gpt-3.5-turbo': { input: 0.5, output: 1.5 },
    'anthropic/claude-3.5-sonnet': { input: 3.0, output: 15.0 },
    'anthropic/claude-3-haiku': { input: 0.25, output: 1.25 },
    'meta-llama/llama-3.1-8b-instruct': { input: 0.18, output: 0.18 },
    'meta-llama/llama-3.1-70b-instruct': { input: 0.88, output: 0.88 },
    'google/gemma-2-9b-it': { input: 0.20, output: 0.20 },
  };

  constructor() {
    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) {
      throw new Error('MONGODB_URI environment variable is not set');
    }
    const client = new MongoClient(mongoUri);
    this.db = client.db();
    this.executionRecordsCollection = this.db.collection<ExecutionRecord>('executionRecords');
    
    this.initializeIndexes();
  }

  private async initializeIndexes() {
    try {
      await this.executionRecordsCollection.createIndex({ userId: 1, timestamp: -1 });
      await this.executionRecordsCollection.createIndex({ notebookId: 1, timestamp: -1 });
      await this.executionRecordsCollection.createIndex({ cellId: 1, timestamp: -1 });
      await this.executionRecordsCollection.createIndex({ model: 1 });
      await this.executionRecordsCollection.createIndex({ timestamp: -1 });
    } catch (error) {
      console.error('Error creating cost tracking indexes:', error);
    }
  }

  calculateCost(model: string, promptTokens: number, completionTokens: number): number {
    const pricing = CostTrackingService.MODEL_PRICING[model as keyof typeof CostTrackingService.MODEL_PRICING];
    
    if (!pricing) {
      // Default pricing for unknown models
      const inputCost = (promptTokens / 1000000) * 1.0; // $1 per 1M tokens
      const outputCost = (completionTokens / 1000000) * 2.0; // $2 per 1M tokens
      return inputCost + outputCost;
    }

    const inputCost = (promptTokens / 1000000) * pricing.input;
    const outputCost = (completionTokens / 1000000) * pricing.output;
    
    return inputCost + outputCost;
  }

  async recordExecution(data: Omit<ExecutionRecord, 'id' | 'cost'>): Promise<ExecutionRecord> {
    const cost = this.calculateCost(data.model, data.promptTokens, data.completionTokens);
    
    const record: ExecutionRecord = {
      ...data,
      id: uuidv4(),
      cost,
    };

    await this.executionRecordsCollection.insertOne(record);
    return record;
  }

  async getCostSummary(filters: {
    userId?: string;
    notebookId?: string;
    cellId?: string;
    startDate?: Date;
    endDate?: Date;
  } = {}): Promise<CostSummary> {
    const query: any = {};
    
    if (filters.userId) query.userId = filters.userId;
    if (filters.notebookId) query.notebookId = filters.notebookId;
    if (filters.cellId) query.cellId = filters.cellId;
    
    if (filters.startDate || filters.endDate) {
      query.timestamp = {};
      if (filters.startDate) query.timestamp.$gte = filters.startDate.getTime();
      if (filters.endDate) query.timestamp.$lte = filters.endDate.getTime();
    }

    const records = await this.executionRecordsCollection.find(query).toArray();

    if (records.length === 0) {
      return {
        totalCost: 0,
        totalTokens: 0,
        totalExecutions: 0,
        avgCostPerExecution: 0,
        avgTokensPerExecution: 0,
        avgExecutionTime: 0,
        modelBreakdown: {},
        dailyUsage: []
      };
    }

    const totalCost = records.reduce((sum, r) => sum + r.cost, 0);
    const totalTokens = records.reduce((sum, r) => sum + r.totalTokens, 0);
    const totalExecutions = records.length;
    const avgExecutionTime = records.reduce((sum, r) => sum + r.executionTimeMs, 0) / totalExecutions;

    // Model breakdown
    const modelBreakdown: { [model: string]: { cost: number; tokens: number; executions: number } } = {};
    records.forEach(record => {
      if (!modelBreakdown[record.model]) {
        modelBreakdown[record.model] = { cost: 0, tokens: 0, executions: 0 };
      }
      modelBreakdown[record.model].cost += record.cost;
      modelBreakdown[record.model].tokens += record.totalTokens;
      modelBreakdown[record.model].executions += 1;
    });

    // Daily usage
    const dailyMap = new Map<string, { cost: number; tokens: number; executions: number }>();
    records.forEach(record => {
      const date = new Date(record.timestamp).toISOString().split('T')[0];
      if (!dailyMap.has(date)) {
        dailyMap.set(date, { cost: 0, tokens: 0, executions: 0 });
      }
      const daily = dailyMap.get(date)!;
      daily.cost += record.cost;
      daily.tokens += record.totalTokens;
      daily.executions += 1;
    });

    const dailyUsage = Array.from(dailyMap.entries())
      .map(([date, data]) => ({ date, ...data }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      totalCost,
      totalTokens,
      totalExecutions,
      avgCostPerExecution: totalCost / totalExecutions,
      avgTokensPerExecution: totalTokens / totalExecutions,
      avgExecutionTime,
      modelBreakdown,
      dailyUsage
    };
  }

  async getTopExpensiveCells(filters: {
    userId?: string;
    notebookId?: string;
    limit?: number;
    days?: number;
  } = {}): Promise<Array<{
    cellId: string;
    notebookId: string;
    totalCost: number;
    totalTokens: number;
    executionCount: number;
    avgCost: number;
    lastExecuted: number;
  }>> {
    const query: any = {};
    
    if (filters.userId) query.userId = filters.userId;
    if (filters.notebookId) query.notebookId = filters.notebookId;
    
    if (filters.days) {
      const cutoff = Date.now() - (filters.days * 24 * 60 * 60 * 1000);
      query.timestamp = { $gte: cutoff };
    }

    const pipeline = [
      { $match: query },
      {
        $group: {
          _id: { cellId: '$cellId', notebookId: '$notebookId' },
          totalCost: { $sum: '$cost' },
          totalTokens: { $sum: '$totalTokens' },
          executionCount: { $sum: 1 },
          lastExecuted: { $max: '$timestamp' }
        }
      },
      {
        $project: {
          cellId: '$_id.cellId',
          notebookId: '$_id.notebookId',
          totalCost: 1,
          totalTokens: 1,
          executionCount: 1,
          avgCost: { $divide: ['$totalCost', '$executionCount'] },
          lastExecuted: 1,
          _id: 0
        }
      },
      { $sort: { totalCost: -1 } },
      { $limit: filters.limit || 10 }
    ];

    const results = await this.executionRecordsCollection.aggregate(pipeline).toArray();
    return results as Array<{
      cellId: string;
      notebookId: string;
      totalCost: number;
      totalTokens: number;
      executionCount: number;
      avgCost: number;
      lastExecuted: number;
    }>;
  }

  async getUserUsageTrends(userId: string, days: number = 30): Promise<{
    trend: 'increasing' | 'decreasing' | 'stable';
    changePercent: number;
    currentPeriodCost: number;
    previousPeriodCost: number;
  }> {
    const now = Date.now();
    const periodMs = days * 24 * 60 * 60 * 1000;
    const currentStart = now - periodMs;
    const previousStart = now - (2 * periodMs);

    const [currentPeriod, previousPeriod] = await Promise.all([
      this.getCostSummary({
        userId,
        startDate: new Date(currentStart),
        endDate: new Date(now)
      }),
      this.getCostSummary({
        userId,
        startDate: new Date(previousStart),
        endDate: new Date(currentStart)
      })
    ]);

    const currentCost = currentPeriod.totalCost;
    const previousCost = previousPeriod.totalCost;
    
    let changePercent = 0;
    let trend: 'increasing' | 'decreasing' | 'stable' = 'stable';

    if (previousCost > 0) {
      changePercent = ((currentCost - previousCost) / previousCost) * 100;
      
      if (Math.abs(changePercent) > 5) {
        trend = changePercent > 0 ? 'increasing' : 'decreasing';
      }
    } else if (currentCost > 0) {
      trend = 'increasing';
      changePercent = 100;
    }

    return {
      trend,
      changePercent,
      currentPeriodCost: currentCost,
      previousPeriodCost: previousCost
    };
  }
}