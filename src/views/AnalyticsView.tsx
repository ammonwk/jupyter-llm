import React, { useState, useEffect } from 'react';
import { 
  LineChart, 
  Line, 
  BarChart, 
  Bar, 
  PieChart, 
  Pie, 
  Cell,
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend,
  ResponsiveContainer,
  Area,
  AreaChart
} from 'recharts';
import { 
  TrendingUp, 
  DollarSign, 
  Zap, 
  Activity,
  BarChart2
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { PageLayout } from '../components/layout/PageLayout';
import { cn } from '../utils/cn';
// import { useNotebookStore } from '../stores/notebookStore';
// import { ApiService } from '../services/api';

type TimeRange = '24h' | '7d' | '30d' | 'all';

interface AnalyticsData {
  executions: Array<{ date: string; count: number; cost: number }>;
  modelUsage: Array<{ model: string; count: number; percentage: number }>;
  tokenUsage: Array<{ date: string; tokens: number }>;
  performance: Array<{ model: string; avgTime: number; successRate: number }>;
  topNotebooks: Array<{ name: string; executions: number; cost: number }>;
  costByModel: Array<{ model: string; cost: number }>;
}

export const AnalyticsView: React.FC = () => {
  const [timeRange, setTimeRange] = useState<TimeRange>('7d');
  const [loading, setLoading] = useState(true);
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData | null>(null);
  
  // Mock data generation
  useEffect(() => {
    generateMockData();
  }, [timeRange]);

  const generateMockData = () => {
    setLoading(true);
    
    // Simulate API call
    setTimeout(() => {
      const days = timeRange === '24h' ? 1 : timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 90;
      const now = new Date();
      
      // Generate execution data
      const executions = Array.from({ length: days }, (_, i) => {
        const date = new Date(now);
        date.setDate(date.getDate() - (days - i - 1));
        return {
          date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          count: Math.floor(Math.random() * 50) + 10,
          cost: Math.random() * 5 + 0.5
        };
      });

      // Model usage
      const modelUsage = [
        { model: 'GPT-4', count: 150, percentage: 35 },
        { model: 'Claude 3', count: 120, percentage: 28 },
        { model: 'GPT-3.5', count: 80, percentage: 19 },
        { model: 'Claude 2', count: 50, percentage: 12 },
        { model: 'Others', count: 25, percentage: 6 }
      ];

      // Token usage over time
      const tokenUsage = executions.map(exec => ({
        date: exec.date,
        tokens: exec.count * (Math.floor(Math.random() * 1000) + 500)
      }));

      // Performance metrics
      const performance = [
        { model: 'GPT-4', avgTime: 2.5, successRate: 98 },
        { model: 'Claude 3', avgTime: 1.8, successRate: 99 },
        { model: 'GPT-3.5', avgTime: 1.2, successRate: 95 },
        { model: 'Claude 2', avgTime: 1.5, successRate: 97 }
      ];

      // Top notebooks
      const topNotebooks = [
        { name: 'Product Review Analysis', executions: 234, cost: 12.50 },
        { name: 'Content Generator', executions: 189, cost: 8.75 },
        { name: 'Data Processor', executions: 156, cost: 15.20 },
        { name: 'Research Assistant', executions: 123, cost: 6.80 },
        { name: 'Code Reviewer', executions: 98, cost: 4.50 }
      ];

      // Cost by model
      const costByModel = modelUsage.map(m => ({
        model: m.model,
        cost: m.count * (Math.random() * 0.1 + 0.02)
      }));

      setAnalyticsData({
        executions,
        modelUsage,
        tokenUsage,
        performance,
        topNotebooks,
        costByModel
      });
      
      setLoading(false);
    }, 500);
  };

  const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

  const totalExecutions = analyticsData?.executions.reduce((sum, d) => sum + d.count, 0) || 0;
  const totalCost = analyticsData?.executions.reduce((sum, d) => sum + d.cost, 0) || 0;
  const totalTokens = analyticsData?.tokenUsage.reduce((sum, d) => sum + d.tokens, 0) || 0;
  const avgSuccessRate = (analyticsData?.performance?.reduce((sum, p) => sum + p.successRate, 0) || 0) / (analyticsData?.performance?.length || 1);

  const StatCard: React.FC<{
    title: string;
    value: string | number;
    change?: number;
    icon: React.ComponentType<{ className?: string }>;
    color?: string;
  }> = ({ title, value, change, icon: Icon, color = 'blue' }) => (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between mb-4">
        <div className={`p-2 rounded-lg bg-${color}-100`}>
          <Icon className={`h-6 w-6 text-${color}-600`} />
        </div>
        {change !== undefined && (
          <span className={cn(
            'text-sm font-medium',
            change >= 0 ? 'text-green-600' : 'text-red-600'
          )}>
            {change >= 0 ? '+' : ''}{change}%
          </span>
        )}
      </div>
      <h3 className="text-sm font-medium text-gray-600">{title}</h3>
      <p className="text-2xl font-bold text-gray-900 mt-1">{value}</p>
    </div>
  );

  if (loading) {
    return (
      <PageLayout backgroundColor="gray">
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <BarChart2 className="h-12 w-12 text-gray-400 mx-auto mb-4 animate-pulse" />
            <p className="text-gray-600">Loading analytics...</p>
          </div>
        </div>
      </PageLayout>
    );
  }

  return (
    <PageLayout
      header={{
        title: 'Analytics Dashboard',
        actions: (
          <div className="flex items-center gap-2">
            {(['24h', '7d', '30d', 'all'] as TimeRange[]).map((range) => (
              <Button
                key={range}
                size="sm"
                variant={timeRange === range ? 'primary' : 'secondary'}
                onClick={() => setTimeRange(range)}
              >
                {range === 'all' ? 'All Time' : range}
              </Button>
            ))}
          </div>
        )
      }}
      padding="lg"
    >
      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatCard
            title="Total Executions"
            value={totalExecutions.toLocaleString()}
            change={12}
            icon={Activity}
            color="blue"
          />
          <StatCard
            title="Total Cost"
            value={`$${totalCost.toFixed(2)}`}
            change={-5}
            icon={DollarSign}
            color="green"
          />
          <StatCard
            title="Tokens Used"
            value={`${(totalTokens / 1000).toFixed(1)}k`}
            change={8}
            icon={Zap}
            color="yellow"
          />
          <StatCard
            title="Success Rate"
            value={`${avgSuccessRate.toFixed(1)}%`}
            icon={TrendingUp}
            color="purple"
          />
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Executions Over Time */}
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Executions Over Time</h3>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={analyticsData?.executions}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip />
                <Area type="monotone" dataKey="count" stroke="#3b82f6" fill="#93c5fd" />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Model Usage */}
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Model Usage</h3>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={analyticsData?.modelUsage}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percentage }) => `${name} ${percentage}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="count"
                >
                  {analyticsData?.modelUsage.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Token Usage */}
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Token Usage</h3>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={analyticsData?.tokenUsage}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="tokens" stroke="#10b981" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Performance by Model */}
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Model Performance</h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={analyticsData?.performance}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="model" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="avgTime" fill="#f59e0b" name="Avg Time (s)" />
                <Bar dataKey="successRate" fill="#10b981" name="Success Rate (%)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Tables */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Top Notebooks */}
          <div className="bg-white rounded-lg shadow">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="text-lg font-medium text-gray-900">Top Notebooks</h3>
            </div>
            <div className="p-6">
              <table className="w-full">
                <thead>
                  <tr className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    <th className="pb-3">Notebook</th>
                    <th className="pb-3 text-right">Executions</th>
                    <th className="pb-3 text-right">Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {analyticsData?.topNotebooks.map((notebook) => (
                    <tr key={notebook.name}>
                      <td className="py-3 text-sm text-gray-900">{notebook.name}</td>
                      <td className="py-3 text-sm text-gray-600 text-right">{notebook.executions}</td>
                      <td className="py-3 text-sm text-gray-600 text-right">${notebook.cost.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Cost by Model */}
          <div className="bg-white rounded-lg shadow">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="text-lg font-medium text-gray-900">Cost by Model</h3>
            </div>
            <div className="p-6">
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={analyticsData?.costByModel} layout="horizontal">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis dataKey="model" type="category" />
                  <Tooltip />
                  <Bar dataKey="cost" fill="#ef4444" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
    </PageLayout>
  );
};