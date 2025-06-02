import { useState, useEffect } from 'react';
import { 
  X, 
  Play, 
  BarChart3, 
  Clock, 
  DollarSign,
  TrendingUp,
  Beaker,
  CheckCircle2,
  Plus
} from 'lucide-react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend,
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar
} from 'recharts';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { cn } from '../../utils/cn';
import toast from 'react-hot-toast';

interface PromptVersion {
  id: string;
  cellId: string;
  versionNumber: number;
  content: string;
  metadata: {
    name?: string;
    description?: string;
  };
}

interface ABTestMetrics {
  executionCount: number;
  avgResponseTime: number;
  avgTokens: number;
  avgCost: number;
  successRate: number;
  timeSeriesData: Array<{
    timestamp: string;
    responseTime: number;
    tokens: number;
    cost: number;
    success: boolean;
  }>;
  qualityScores?: {
    relevance: number;
    clarity: number;
    completeness: number;
    accuracy: number;
  };
}

interface ABTest {
  id: string;
  name: string;
  description?: string;
  cellId: string;
  versions: string[];
  status: 'draft' | 'running' | 'completed' | 'paused';
  metrics: {
    [versionId: string]: ABTestMetrics;
  };
  createdAt: number;
  updatedAt: number;
  config: {
    sampleSize?: number;
    confidenceLevel?: number;
    scheduledEnd?: number;
  };
}

interface EnhancedABTestDialogProps {
  isOpen: boolean;
  onClose: () => void;
  notebookId: string;
  cellId: string;
  selectedVersions: PromptVersion[];
  onTestCreated: () => void;
}

export function EnhancedABTestDialog({
  isOpen,
  onClose,
  notebookId,
  cellId,
  selectedVersions,
  onTestCreated
}: EnhancedABTestDialogProps) {
  const [testName, setTestName] = useState('');
  const [testDescription, setTestDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [abTests, setAbTests] = useState<ABTest[]>([]);
  const [selectedTest, setSelectedTest] = useState<ABTest | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'timeline' | 'comparison'>('overview');
  const [sampleSize, setSampleSize] = useState('100');
  const [confidenceLevel, setConfidenceLevel] = useState('95');

  useEffect(() => {
    if (isOpen) {
      loadABTests();
    }
  }, [isOpen, notebookId]);

  const loadABTests = async () => {
    // Simulate loading with mock data
    setTimeout(() => {
      const mockTests: ABTest[] = [
        {
          id: '1',
          name: 'Formal vs Casual Tone',
          description: 'Testing response quality with different writing styles',
          cellId,
          versions: selectedVersions.slice(0, 2).map(v => v.id),
          status: 'running',
          metrics: Object.fromEntries(
            selectedVersions.slice(0, 2).map(v => [
              v.id,
              {
                executionCount: Math.floor(Math.random() * 100) + 50,
                avgResponseTime: Math.random() * 1000 + 500,
                avgTokens: Math.floor(Math.random() * 500) + 200,
                avgCost: Math.random() * 0.1 + 0.01,
                successRate: Math.random() * 0.2 + 0.8,
                timeSeriesData: Array.from({ length: 24 }, (_, i) => ({
                  timestamp: new Date(Date.now() - (24 - i) * 3600000).toISOString(),
                  responseTime: Math.random() * 1000 + 500,
                  tokens: Math.floor(Math.random() * 500) + 200,
                  cost: Math.random() * 0.1 + 0.01,
                  success: Math.random() > 0.1
                })),
                qualityScores: {
                  relevance: Math.random() * 0.3 + 0.7,
                  clarity: Math.random() * 0.3 + 0.7,
                  completeness: Math.random() * 0.3 + 0.7,
                  accuracy: Math.random() * 0.3 + 0.7
                }
              }
            ])
          ),
          createdAt: Date.now() - 86400000,
          updatedAt: Date.now(),
          config: {
            sampleSize: 100,
            confidenceLevel: 95
          }
        }
      ];
      setAbTests(mockTests);
      if (mockTests.length > 0) {
        setSelectedTest(mockTests[0]);
      }
    }, 300);
  };

  const createABTest = async () => {
    if (!testName.trim() || selectedVersions.length < 2) return;

    setLoading(true);
    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      toast.success('A/B test created successfully');
      await loadABTests();
      setTestName('');
      setTestDescription('');
      onTestCreated();
    } catch (error) {
      console.error('Failed to create A/B test:', error);
      toast.error('Failed to create A/B test');
    } finally {
      setLoading(false);
    }
  };

  // const updateTestStatus = async (testId: string, status: ABTest['status']) => {
  //   try {
  //     toast.success(`Test ${status === 'running' ? 'started' : status}`);
  //     await loadABTests();
  //   } catch (error) {
  //     console.error('Failed to update test status:', error);
  //     toast.error('Failed to update test status');
  //   }
  // };

  const getVersionName = (versionId: string) => {
    const version = selectedVersions.find(v => v.id === versionId);
    return version?.metadata.name || `Version ${version?.versionNumber}`;
  };

  const calculateStatisticalSignificance = (test: ABTest) => {
    // Simplified statistical significance calculation
    const versions = Object.entries(test.metrics);
    if (versions.length < 2) return null;

    const [v1, v2] = versions;
    const diff = Math.abs(v1[1].successRate - v2[1].successRate);
    const avgSampleSize = (v1[1].executionCount + v2[1].executionCount) / 2;
    
    // Simplified calculation - in reality, you'd use proper statistical tests
    const significance = diff * Math.sqrt(avgSampleSize) * 10;
    return Math.min(significance, 99.9);
  };

  const getWinningVersion = (test: ABTest) => {
    const versions = Object.entries(test.metrics);
    if (versions.length < 2) return null;

    return versions.reduce((best, current) => {
      const bestScore = best[1].successRate * 0.4 + 
                       (1 - best[1].avgCost) * 0.3 + 
                       (1 - best[1].avgResponseTime / 5000) * 0.3;
      const currentScore = current[1].successRate * 0.4 + 
                          (1 - current[1].avgCost) * 0.3 + 
                          (1 - current[1].avgResponseTime / 5000) * 0.3;
      return currentScore > bestScore ? current : best;
    });
  };

  const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-6xl max-h-[90vh] overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b">
          <div className="flex items-center gap-3">
            <Beaker className="h-5 w-5 text-blue-600" />
            <h2 className="text-lg font-semibold">A/B Testing Laboratory</h2>
          </div>
          <IconButton onClick={onClose}>
            <X className="h-4 w-4" />
          </IconButton>
        </div>

        <div className="flex h-[calc(90vh-60px)]">
          {/* Sidebar */}
          <div className="w-80 border-r border-gray-200 p-4 overflow-y-auto">
            {/* Create New Test */}
            <div className="mb-6">
              <h3 className="font-medium mb-3 flex items-center gap-2">
                <Plus className="h-4 w-4" />
                Create New Test
              </h3>
              
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Test Name</label>
                  <input
                    type="text"
                    value={testName}
                    onChange={(e) => setTestName(e.target.value)}
                    placeholder="e.g., Tone Comparison"
                    className="w-full px-3 py-2 border rounded-md text-sm"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium mb-1">Description</label>
                  <textarea
                    value={testDescription}
                    onChange={(e) => setTestDescription(e.target.value)}
                    placeholder="What are you testing?"
                    rows={2}
                    className="w-full px-3 py-2 border rounded-md text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-sm font-medium mb-1">Sample Size</label>
                    <input
                      type="number"
                      value={sampleSize}
                      onChange={(e) => setSampleSize(e.target.value)}
                      className="w-full px-3 py-2 border rounded-md text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Confidence</label>
                    <select
                      value={confidenceLevel}
                      onChange={(e) => setConfidenceLevel(e.target.value)}
                      className="w-full px-3 py-2 border rounded-md text-sm"
                    >
                      <option value="90">90%</option>
                      <option value="95">95%</option>
                      <option value="99">99%</option>
                    </select>
                  </div>
                </div>

                <Button
                  onClick={createABTest}
                  disabled={loading || !testName.trim() || selectedVersions.length < 2}
                  className="w-full gap-2"
                  size="sm"
                >
                  <Play className="h-4 w-4" />
                  {loading ? 'Creating...' : 'Start Test'}
                </Button>
              </div>
            </div>

            {/* Existing Tests */}
            <div>
              <h3 className="font-medium mb-3">Active Tests</h3>
              {abTests.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-4">
                  No tests yet
                </p>
              ) : (
                <div className="space-y-2">
                  {abTests.map((test) => (
                    <button
                      key={test.id}
                      onClick={() => setSelectedTest(test)}
                      className={cn(
                        'w-full text-left p-3 rounded-lg border transition-colors',
                        selectedTest?.id === test.id
                          ? 'border-blue-600 bg-blue-50'
                          : 'border-gray-200 hover:border-gray-300'
                      )}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <h4 className="font-medium text-sm">{test.name}</h4>
                        <span className={cn(
                          'px-2 py-0.5 rounded text-xs font-medium',
                          test.status === 'running' ? 'bg-green-100 text-green-800' :
                          test.status === 'completed' ? 'bg-blue-100 text-blue-800' :
                          test.status === 'paused' ? 'bg-yellow-100 text-yellow-800' :
                          'bg-gray-100 text-gray-800'
                        )}>
                          {test.status}
                        </span>
                      </div>
                      <p className="text-xs text-gray-600 line-clamp-2">
                        {test.description}
                      </p>
                      <div className="flex items-center gap-3 mt-2 text-xs text-gray-500">
                        <span>{test.versions.length} versions</span>
                        <span>•</span>
                        <span>
                          {Object.values(test.metrics).reduce((sum, m) => sum + m.executionCount, 0)} runs
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Main Content */}
          <div className="flex-1 overflow-y-auto">
            {selectedTest ? (
              <>
                {/* Tabs */}
                <div className="border-b border-gray-200 px-6">
                  <div className="flex gap-6">
                    {(['overview', 'timeline', 'comparison'] as const).map((tab) => (
                      <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={cn(
                          'py-3 px-1 border-b-2 font-medium text-sm capitalize transition-colors',
                          activeTab === tab
                            ? 'border-blue-600 text-blue-600'
                            : 'border-transparent text-gray-600 hover:text-gray-900'
                        )}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Tab Content */}
                <div className="p-6">
                  {activeTab === 'overview' && (
                    <div className="space-y-6">
                      {/* Winner Banner */}
                      {selectedTest.status === 'completed' && (
                        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                          <div className="flex items-center gap-3">
                            <CheckCircle2 className="h-6 w-6 text-green-600" />
                            <div>
                              <h3 className="font-medium text-green-900">
                                Winner: {getVersionName(getWinningVersion(selectedTest)?.[0] || '')}
                              </h3>
                              <p className="text-sm text-green-700 mt-1">
                                Statistical significance: {calculateStatisticalSignificance(selectedTest)?.toFixed(1)}%
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Version Cards */}
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {Object.entries(selectedTest.metrics).map(([versionId, metrics], index) => (
                          <div key={versionId} className="border rounded-lg p-6">
                            <div className="flex items-center justify-between mb-4">
                              <h4 className="font-medium text-lg">
                                {getVersionName(versionId)}
                              </h4>
                              <div 
                                className="w-3 h-3 rounded-full" 
                                style={{ backgroundColor: COLORS[index] }}
                              />
                            </div>

                            {/* Metrics Grid */}
                            <div className="grid grid-cols-2 gap-4 mb-6">
                              <div className="bg-gray-50 rounded-lg p-3">
                                <div className="flex items-center gap-2 text-gray-600 mb-1">
                                  <BarChart3 className="h-4 w-4" />
                                  <span className="text-xs">Executions</span>
                                </div>
                                <p className="text-xl font-bold">{metrics.executionCount}</p>
                              </div>
                              
                              <div className="bg-gray-50 rounded-lg p-3">
                                <div className="flex items-center gap-2 text-gray-600 mb-1">
                                  <TrendingUp className="h-4 w-4" />
                                  <span className="text-xs">Success Rate</span>
                                </div>
                                <p className="text-xl font-bold">
                                  {(metrics.successRate * 100).toFixed(1)}%
                                </p>
                              </div>
                              
                              <div className="bg-gray-50 rounded-lg p-3">
                                <div className="flex items-center gap-2 text-gray-600 mb-1">
                                  <Clock className="h-4 w-4" />
                                  <span className="text-xs">Avg Time</span>
                                </div>
                                <p className="text-xl font-bold">
                                  {(metrics.avgResponseTime / 1000).toFixed(1)}s
                                </p>
                              </div>
                              
                              <div className="bg-gray-50 rounded-lg p-3">
                                <div className="flex items-center gap-2 text-gray-600 mb-1">
                                  <DollarSign className="h-4 w-4" />
                                  <span className="text-xs">Avg Cost</span>
                                </div>
                                <p className="text-xl font-bold">
                                  ${metrics.avgCost.toFixed(3)}
                                </p>
                              </div>
                            </div>

                            {/* Quality Scores */}
                            {metrics.qualityScores && (
                              <div>
                                <h5 className="text-sm font-medium text-gray-700 mb-2">
                                  Quality Scores
                                </h5>
                                <div className="space-y-2">
                                  {Object.entries(metrics.qualityScores).map(([key, value]) => (
                                    <div key={key}>
                                      <div className="flex justify-between text-xs mb-1">
                                        <span className="capitalize">{key}</span>
                                        <span>{(value * 100).toFixed(0)}%</span>
                                      </div>
                                      <div className="w-full bg-gray-200 rounded-full h-2">
                                        <div
                                          className="bg-blue-600 h-2 rounded-full"
                                          style={{ width: `${value * 100}%` }}
                                        />
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeTab === 'timeline' && (
                    <div className="space-y-6">
                      <h3 className="font-medium text-gray-900">Performance Over Time</h3>
                      
                      {/* Response Time Chart */}
                      <div className="bg-white border rounded-lg p-4">
                        <h4 className="text-sm font-medium text-gray-700 mb-4">Response Time</h4>
                        <ResponsiveContainer width="100%" height={300}>
                          <LineChart>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis 
                              dataKey="timestamp"
                              type="category"
                              allowDuplicatedCategory={false}
                            />
                            <YAxis />
                            <Tooltip />
                            <Legend />
                            {Object.entries(selectedTest.metrics).map(([versionId, metrics], index) => (
                              <Line
                                key={versionId}
                                data={metrics.timeSeriesData}
                                type="monotone"
                                dataKey="responseTime"
                                stroke={COLORS[index]}
                                name={getVersionName(versionId)}
                                strokeWidth={2}
                              />
                            ))}
                          </LineChart>
                        </ResponsiveContainer>
                      </div>

                      {/* Cost Chart */}
                      <div className="bg-white border rounded-lg p-4">
                        <h4 className="text-sm font-medium text-gray-700 mb-4">Cost per Execution</h4>
                        <ResponsiveContainer width="100%" height={300}>
                          <LineChart>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis 
                              dataKey="timestamp"
                              type="category"
                              allowDuplicatedCategory={false}
                            />
                            <YAxis />
                            <Tooltip />
                            <Legend />
                            {Object.entries(selectedTest.metrics).map(([versionId, metrics], index) => (
                              <Line
                                key={versionId}
                                data={metrics.timeSeriesData}
                                type="monotone"
                                dataKey="cost"
                                stroke={COLORS[index]}
                                name={getVersionName(versionId)}
                                strokeWidth={2}
                              />
                            ))}
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}

                  {activeTab === 'comparison' && (
                    <div className="space-y-6">
                      <h3 className="font-medium text-gray-900">Side-by-Side Comparison</h3>
                      
                      {/* Radar Chart */}
                      <div className="bg-white border rounded-lg p-6">
                        <h4 className="text-sm font-medium text-gray-700 mb-4">Multi-dimensional Analysis</h4>
                        <ResponsiveContainer width="100%" height={400}>
                          <RadarChart data={[
                            { metric: 'Success Rate', ...Object.fromEntries(Object.entries(selectedTest.metrics).map(([versionId, metrics]) => [getVersionName(versionId), metrics.successRate * 100])) },
                            { metric: 'Speed', ...Object.fromEntries(Object.entries(selectedTest.metrics).map(([versionId, metrics]) => [getVersionName(versionId), (1 - metrics.avgResponseTime / 5000) * 100])) },
                            { metric: 'Cost Efficiency', ...Object.fromEntries(Object.entries(selectedTest.metrics).map(([versionId, metrics]) => [getVersionName(versionId), (1 - metrics.avgCost) * 100])) },
                            { metric: 'Token Efficiency', ...Object.fromEntries(Object.entries(selectedTest.metrics).map(([versionId, metrics]) => [getVersionName(versionId), (1 - metrics.avgTokens / 1000) * 100])) }
                          ]}>
                            <PolarGrid />
                            <PolarAngleAxis dataKey="metric" />
                            <PolarRadiusAxis angle={90} domain={[0, 100]} />
                            {Object.entries(selectedTest.metrics).map(([versionId], index) => (
                              <Radar
                                key={versionId}
                                dataKey={getVersionName(versionId)}
                                stroke={COLORS[index]}
                                fill={COLORS[index]}
                                fillOpacity={0.3}
                                name={getVersionName(versionId)}
                              />
                            ))}
                            <Legend />
                          </RadarChart>
                        </ResponsiveContainer>
                      </div>

                      {/* Detailed Comparison Table */}
                      <div className="bg-white border rounded-lg overflow-hidden">
                        <table className="w-full">
                          <thead>
                            <tr className="bg-gray-50 border-b">
                              <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">
                                Metric
                              </th>
                              {Object.entries(selectedTest.metrics).map(([versionId]) => (
                                <th key={versionId} className="px-4 py-3 text-left text-sm font-medium text-gray-700">
                                  {getVersionName(versionId)}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200">
                            <tr>
                              <td className="px-4 py-3 text-sm text-gray-600">Executions</td>
                              {Object.values(selectedTest.metrics).map((metrics, i) => (
                                <td key={i} className="px-4 py-3 text-sm">
                                  {metrics.executionCount}
                                </td>
                              ))}
                            </tr>
                            <tr>
                              <td className="px-4 py-3 text-sm text-gray-600">Success Rate</td>
                              {Object.values(selectedTest.metrics).map((metrics, i) => (
                                <td key={i} className="px-4 py-3 text-sm">
                                  {(metrics.successRate * 100).toFixed(1)}%
                                </td>
                              ))}
                            </tr>
                            <tr>
                              <td className="px-4 py-3 text-sm text-gray-600">Avg Response Time</td>
                              {Object.values(selectedTest.metrics).map((metrics, i) => (
                                <td key={i} className="px-4 py-3 text-sm">
                                  {(metrics.avgResponseTime / 1000).toFixed(2)}s
                                </td>
                              ))}
                            </tr>
                            <tr>
                              <td className="px-4 py-3 text-sm text-gray-600">Avg Tokens</td>
                              {Object.values(selectedTest.metrics).map((metrics, i) => (
                                <td key={i} className="px-4 py-3 text-sm">
                                  {metrics.avgTokens.toFixed(0)}
                                </td>
                              ))}
                            </tr>
                            <tr>
                              <td className="px-4 py-3 text-sm text-gray-600">Avg Cost</td>
                              {Object.values(selectedTest.metrics).map((metrics, i) => (
                                <td key={i} className="px-4 py-3 text-sm">
                                  ${metrics.avgCost.toFixed(4)}
                                </td>
                              ))}
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex items-center justify-center h-full">
                <div className="text-center">
                  <Beaker className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600">Select a test to view details</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}