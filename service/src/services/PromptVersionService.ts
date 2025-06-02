import { MongoClient, Db, Collection } from 'mongodb';
import { v4 as uuidv4 } from 'uuid';
import { PromptVersion, ABTest, ABTestResult } from '../types/prompt-version.types';

export class PromptVersionService {
  private db: Db;
  private promptVersionsCollection: Collection<PromptVersion>;
  private abTestsCollection: Collection<ABTest>;
  private abTestResultsCollection: Collection<ABTestResult>;

  constructor() {
    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) {
      throw new Error('MONGODB_URI environment variable is not set');
    }
    const client = new MongoClient(mongoUri);
    this.db = client.db();
    this.promptVersionsCollection = this.db.collection<PromptVersion>('promptVersions');
    this.abTestsCollection = this.db.collection<ABTest>('abTests');
    this.abTestResultsCollection = this.db.collection<ABTestResult>('abTestResults');
    
    this.initializeIndexes();
  }

  private async initializeIndexes() {
    try {
      await this.promptVersionsCollection.createIndex({ cellId: 1, versionNumber: 1 }, { unique: true });
      await this.promptVersionsCollection.createIndex({ cellId: 1, isActive: 1 });
      await this.abTestsCollection.createIndex({ notebookId: 1 });
      await this.abTestsCollection.createIndex({ cellId: 1 });
      await this.abTestResultsCollection.createIndex({ versionId: 1 });
    } catch (error) {
      console.error('Error creating prompt version indexes:', error);
    }
  }

  async createVersion(cellId: string, content: string, metadata: PromptVersion['metadata'] = {}): Promise<PromptVersion> {
    // Get the next version number
    const latestVersion = await this.promptVersionsCollection
      .findOne(
        { cellId },
        { sort: { versionNumber: -1 } }
      );

    const versionNumber = latestVersion ? latestVersion.versionNumber + 1 : 1;

    const version: PromptVersion = {
      id: uuidv4(),
      cellId,
      versionNumber,
      content,
      isActive: false, // New versions start as inactive
      createdAt: Date.now(),
      metadata
    };

    await this.promptVersionsCollection.insertOne(version);
    return version;
  }

  async getVersions(cellId: string): Promise<PromptVersion[]> {
    return await this.promptVersionsCollection
      .find({ cellId })
      .sort({ versionNumber: -1 })
      .toArray();
  }

  async getActiveVersion(cellId: string): Promise<PromptVersion | null> {
    return await this.promptVersionsCollection.findOne({ 
      cellId, 
      isActive: true 
    });
  }

  async setActiveVersion(cellId: string, versionId: string): Promise<void> {
    // Deactivate all versions for this cell
    await this.promptVersionsCollection.updateMany(
      { cellId },
      { $set: { isActive: false } }
    );

    // Activate the specified version
    await this.promptVersionsCollection.updateOne(
      { id: versionId, cellId },
      { $set: { isActive: true } }
    );
  }

  async deleteVersion(versionId: string): Promise<boolean> {
    const result = await this.promptVersionsCollection.deleteOne({ id: versionId });
    return result.deletedCount > 0;
  }

  async createABTest(data: Omit<ABTest, 'id' | 'createdAt' | 'updatedAt' | 'metrics'> & { status?: ABTest['status'] }): Promise<ABTest> {
    const abTest: ABTest = {
      ...data,
      id: uuidv4(),
      metrics: {},
      status: data.status || 'draft',
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    await this.abTestsCollection.insertOne(abTest);
    return abTest;
  }

  async getABTests(notebookId: string): Promise<ABTest[]> {
    return await this.abTestsCollection
      .find({ notebookId })
      .sort({ updatedAt: -1 })
      .toArray();
  }

  async getABTest(testId: string): Promise<ABTest | null> {
    return await this.abTestsCollection.findOne({ id: testId });
  }

  async updateABTestStatus(testId: string, status: ABTest['status']): Promise<void> {
    await this.abTestsCollection.updateOne(
      { id: testId },
      { 
        $set: { 
          status,
          updatedAt: Date.now()
        }
      }
    );
  }

  async recordABTestResult(result: ABTestResult): Promise<void> {
    await this.abTestResultsCollection.insertOne(result);

    // Update metrics for the test
    const test = await this.getABTest(result.versionId);
    if (test) {
      await this.updateABTestMetrics(test.id, result.versionId);
    }
  }

  private async updateABTestMetrics(testId: string, versionId: string): Promise<void> {
    const results = await this.abTestResultsCollection
      .find({ versionId })
      .toArray();

    if (results.length === 0) return;

    const metrics = {
      executionCount: results.length,
      avgResponseTime: results.reduce((sum, r) => sum + r.executionTime, 0) / results.length,
      avgTokens: results.reduce((sum, r) => sum + (r.tokensUsed?.total || 0), 0) / results.length,
      avgCost: results.reduce((sum, r) => sum + (r.cost || 0), 0) / results.length,
      successRate: results.filter(r => r.output && !r.output.includes('Error')).length / results.length
    };

    await this.abTestsCollection.updateOne(
      { id: testId },
      { 
        $set: { 
          [`metrics.${versionId}`]: metrics,
          updatedAt: Date.now()
        }
      }
    );
  }

  async getABTestResults(testId: string): Promise<ABTestResult[]> {
    const test = await this.getABTest(testId);
    if (!test) return [];

    const results: ABTestResult[] = [];
    for (const versionId of test.versions) {
      const versionResults = await this.abTestResultsCollection
        .find({ versionId })
        .sort({ timestamp: -1 })
        .toArray();
      results.push(...versionResults);
    }

    return results.sort((a, b) => b.timestamp - a.timestamp);
  }

  async compareVersions(versionIds: string[]): Promise<{
    versions: PromptVersion[];
    metrics: { [versionId: string]: any };
  }> {
    const versions = await this.promptVersionsCollection
      .find({ id: { $in: versionIds } })
      .toArray();

    const metrics: { [versionId: string]: any } = {};
    
    for (const versionId of versionIds) {
      const results = await this.abTestResultsCollection
        .find({ versionId })
        .toArray();

      if (results.length > 0) {
        metrics[versionId] = {
          executionCount: results.length,
          avgResponseTime: results.reduce((sum, r) => sum + r.executionTime, 0) / results.length,
          avgTokens: results.reduce((sum, r) => sum + (r.tokensUsed?.total || 0), 0) / results.length,
          avgCost: results.reduce((sum, r) => sum + (r.cost || 0), 0) / results.length,
          successRate: results.filter(r => r.output && !r.output.includes('Error')).length / results.length,
          lastExecuted: Math.max(...results.map(r => r.timestamp))
        };
      } else {
        metrics[versionId] = {
          executionCount: 0,
          avgResponseTime: 0,
          avgTokens: 0,
          avgCost: 0,
          successRate: 0,
          lastExecuted: 0
        };
      }
    }

    return { versions, metrics };
  }
}