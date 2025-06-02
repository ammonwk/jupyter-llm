import { useState, useEffect } from 'react';
import { DollarSign, Zap, Activity, TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface CostSummary {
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

interface UsageTrends {
  trend: 'increasing' | 'decreasing' | 'stable';
  changePercent: number;
  currentPeriodCost: number;
  previousPeriodCost: number;
}

interface AnalyticsDashboardProps {
  notebookId?: string;
}

export function AnalyticsDashboard({ notebookId }: AnalyticsDashboardProps) {
  const [costSummary, setCostSummary] = useState<CostSummary | null>(null);
  const [usageTrends, setUsageTrends] = useState<UsageTrends | null>(null);
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d'>('30d');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAnalytics();
  }, [notebookId, timeRange]);

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (notebookId) params.append('notebookId', notebookId);
      
      // Calculate date range
      const endDate = new Date();
      const startDate = new Date();
      const days = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 90;
      startDate.setDate(endDate.getDate() - days);
      
      params.append('startDate', startDate.toISOString());
      params.append('endDate', endDate.toISOString());

      const [costResponse, trendsResponse] = await Promise.all([
        fetch(`/api/analytics/cost-summary?${params}`),
        notebookId ? Promise.resolve(null) : fetch('/api/analytics/usage-trends')
      ]);

      if (costResponse.ok) {
        const costData = await costResponse.json();
        setCostSummary(costData);
      }

      if (trendsResponse && trendsResponse.ok) {
        const trendsData = await trendsResponse.json();
        setUsageTrends(trendsData);
      }
    } catch (error) {
      console.error('Failed to load analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 4,
      maximumFractionDigits: 4
    }).format(amount);
  };

  const formatNumber = (num: number) => {
    if (num >= 1000000) {
      return (num / 1000000).toFixed(1) + 'M';
    }
    if (num >= 1000) {
      return (num / 1000).toFixed(1) + 'K';
    }
    return num.toFixed(0);
  };

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'increasing': return <TrendingUp className="h-4 w-4 text-red-500" />;
      case 'decreasing': return <TrendingDown className="h-4 w-4 text-green-500" />;
      default: return <Minus className="h-4 w-4 text-gray-500" />;
    }
  };

  if (loading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-48"></div>
          <div className="grid grid-cols-3 gap-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-24 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!costSummary) {
    return (
      <div className="p-6 text-center text-gray-500">
        No analytics data available
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Analytics Dashboard</h2>
        <select
          value={timeRange}
          onChange={(e) => setTimeRange(e.target.value as any)}
          className="px-3 py-1 border rounded-md text-sm"
        >
          <option value="7d">Last 7 days</option>
          <option value="30d">Last 30 days</option>
          <option value="90d">Last 90 days</option>
        </select>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-lg border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Cost</p>
              <p className="text-2xl font-semibold">{formatCurrency(costSummary.totalCost)}</p>
              {usageTrends && (
                <div className="flex items-center gap-1 mt-1">
                  {getTrendIcon(usageTrends.trend)}
                  <span className={`text-xs ${
                    usageTrends.trend === 'increasing' ? 'text-red-600' : 
                    usageTrends.trend === 'decreasing' ? 'text-green-600' : 'text-gray-600'
                  }`}>
                    {Math.abs(usageTrends.changePercent).toFixed(1)}%
                  </span>
                </div>
              )}
            </div>
            <DollarSign className="h-8 w-8 text-green-600" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Tokens</p>
              <p className="text-2xl font-semibold">{formatNumber(costSummary.totalTokens)}</p>
              <p className="text-xs text-gray-500 mt-1">
                Avg: {formatNumber(costSummary.avgTokensPerExecution)}/exec
              </p>
            </div>
            <Zap className="h-8 w-8 text-blue-600" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Executions</p>
              <p className="text-2xl font-semibold">{costSummary.totalExecutions}</p>
              <p className="text-xs text-gray-500 mt-1">
                Avg: {costSummary.avgExecutionTime.toFixed(0)}ms
              </p>
            </div>
            <Activity className="h-8 w-8 text-purple-600" />
          </div>
        </div>
      </div>

      {/* Model Breakdown */}
      {Object.keys(costSummary.modelBreakdown).length > 0 && (
        <div className="bg-white p-6 rounded-lg border">
          <h3 className="font-medium mb-4">Model Usage</h3>
          <div className="space-y-3">
            {Object.entries(costSummary.modelBreakdown).map(([model, data]) => (
              <div key={model} className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-sm">{model}</p>
                  <p className="text-xs text-gray-500">
                    {data.executions} executions • {formatNumber(data.tokens)} tokens
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-medium">{formatCurrency(data.cost)}</p>
                  <p className="text-xs text-gray-500">
                    {formatCurrency(data.cost / data.executions)}/exec
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Daily Usage Chart */}
      {costSummary.dailyUsage.length > 0 && (
        <div className="bg-white p-6 rounded-lg border">
          <h3 className="font-medium mb-4">Daily Usage</h3>
          <div className="space-y-2">
            {costSummary.dailyUsage.slice(-7).map((day) => {
              const maxCost = Math.max(...costSummary.dailyUsage.map(d => d.cost));
              const width = maxCost > 0 ? (day.cost / maxCost) * 100 : 0;
              
              return (
                <div key={day.date} className="flex items-center gap-3">
                  <div className="w-20 text-xs text-gray-600">
                    {new Date(day.date).toLocaleDateString('en-US', { 
                      month: 'short', 
                      day: 'numeric' 
                    })}
                  </div>
                  <div className="flex-1 bg-gray-100 rounded-full h-4 overflow-hidden">
                    <div 
                      className="h-full bg-blue-500 transition-all duration-300"
                      style={{ width: `${width}%` }}
                    />
                  </div>
                  <div className="w-16 text-xs text-gray-600 text-right">
                    {formatCurrency(day.cost)}
                  </div>
                  <div className="w-12 text-xs text-gray-500 text-right">
                    {day.executions}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}