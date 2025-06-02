import { useState, useEffect } from 'react';
import { X, Play, Pause, BarChart3, Clock, Zap, DollarSign } from 'lucide-react';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';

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

interface ABTest {
  id: string;
  name: string;
  description?: string;
  cellId: string;
  versions: string[];
  status: 'draft' | 'running' | 'completed' | 'paused';
  metrics: {
    [versionId: string]: {
      executionCount: number;
      avgResponseTime: number;
      avgTokens: number;
      avgCost: number;
      successRate: number;
    };
  };
  createdAt: number;
  updatedAt: number;
}

interface ABTestDialogProps {
  isOpen: boolean;
  onClose: () => void;
  notebookId: string;
  cellId: string;
  selectedVersions: PromptVersion[];
  onTestCreated: () => void;
}

export function ABTestDialog({
  isOpen,
  onClose,
  notebookId,
  cellId,
  selectedVersions,
  onTestCreated
}: ABTestDialogProps) {
  const [testName, setTestName] = useState('');
  const [testDescription, setTestDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [abTests, setAbTests] = useState<ABTest[]>([]);

  useEffect(() => {
    if (isOpen) {
      loadABTests();
    }
  }, [isOpen, notebookId]);

  const loadABTests = async () => {
    try {
      const response = await fetch(`/api/prompt-versions/notebooks/${notebookId}/ab-tests`);
      if (response.ok) {
        const data = await response.json();
        setAbTests(data.filter((test: ABTest) => test.cellId === cellId));
      }
    } catch (error) {
      console.error('Failed to load A/B tests:', error);
    }
  };

  const createABTest = async () => {
    if (!testName.trim() || selectedVersions.length < 2) return;

    setLoading(true);
    try {
      const response = await fetch(`/api/prompt-versions/notebooks/${notebookId}/ab-tests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          cellId,
          name: testName,
          description: testDescription,
          versions: selectedVersions.map(v => v.id)
        }),
      });

      if (response.ok) {
        await loadABTests();
        setTestName('');
        setTestDescription('');
        onTestCreated();
      }
    } catch (error) {
      console.error('Failed to create A/B test:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateTestStatus = async (testId: string, status: ABTest['status']) => {
    try {
      const response = await fetch(`/api/prompt-versions/ab-tests/${testId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status }),
      });

      if (response.ok) {
        await loadABTests();
      }
    } catch (error) {
      console.error('Failed to update test status:', error);
    }
  };

  const getVersionName = (versionId: string) => {
    const version = selectedVersions.find(v => v.id === versionId);
    return version?.metadata.name || `Version ${version?.versionNumber}`;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-semibold">A/B Testing</h2>
          <IconButton onClick={onClose}>
            <X className="h-4 w-4" />
          </IconButton>
        </div>

        <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
          {/* Create New A/B Test */}
          <div className="mb-8 p-4 border rounded-lg">
            <h3 className="font-medium mb-4">Create New A/B Test</h3>
            
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium mb-1">Test Name</label>
                <input
                  type="text"
                  value={testName}
                  onChange={(e) => setTestName(e.target.value)}
                  placeholder="e.g., Formal vs Casual Tone"
                  className="w-full px-3 py-2 border rounded-md"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Description</label>
                <input
                  type="text"
                  value={testDescription}
                  onChange={(e) => setTestDescription(e.target.value)}
                  placeholder="What are you testing?"
                  className="w-full px-3 py-2 border rounded-md"
                />
              </div>
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium mb-2">
                Selected Versions ({selectedVersions.length})
              </label>
              <div className="grid grid-cols-2 gap-4">
                {selectedVersions.map((version) => (
                  <div key={version.id} className="p-3 border rounded-lg">
                    <div className="font-medium text-sm mb-1">
                      {version.metadata.name || `Version ${version.versionNumber}`}
                    </div>
                    <div className="text-xs text-gray-600">
                      {version.content.slice(0, 100)}...
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <Button
              onClick={createABTest}
              disabled={loading || !testName.trim() || selectedVersions.length < 2}
              className="gap-2"
            >
              <Play className="h-4 w-4" />
              {loading ? 'Creating...' : 'Create A/B Test'}
            </Button>
          </div>

          {/* Existing A/B Tests */}
          <div>
            <h3 className="font-medium mb-4">Existing A/B Tests</h3>
            
            {abTests.length === 0 ? (
              <p className="text-gray-500 text-center py-8">
                No A/B tests created yet for this cell.
              </p>
            ) : (
              <div className="space-y-4">
                {abTests.map((test) => (
                  <div key={test.id} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <h4 className="font-medium">{test.name}</h4>
                        {test.description && (
                          <p className="text-sm text-gray-600">{test.description}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-1 rounded text-xs font-medium ${
                          test.status === 'running' ? 'bg-green-100 text-green-800' :
                          test.status === 'completed' ? 'bg-blue-100 text-blue-800' :
                          test.status === 'paused' ? 'bg-yellow-100 text-yellow-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {test.status}
                        </span>
                        {test.status === 'draft' && (
                          <Button
                            size="sm"
                            onClick={() => updateTestStatus(test.id, 'running')}
                          >
                            Start
                          </Button>
                        )}
                        {test.status === 'running' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => updateTestStatus(test.id, 'paused')}
                          >
                            <Pause className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>

                    {/* Metrics */}
                    <div className="grid grid-cols-2 gap-4">
                      {test.versions.map((versionId) => {
                        const metrics = test.metrics[versionId];
                        return (
                          <div key={versionId} className="p-3 bg-gray-50 rounded">
                            <h5 className="font-medium mb-2">{getVersionName(versionId)}</h5>
                            {metrics ? (
                              <div className="grid grid-cols-2 gap-2 text-xs">
                                <div className="flex items-center gap-1">
                                  <BarChart3 className="h-3 w-3" />
                                  <span>{metrics.executionCount} runs</span>
                                </div>
                                <div className="flex items-center gap-1">
                                  <Clock className="h-3 w-3" />
                                  <span>{metrics.avgResponseTime.toFixed(0)}ms</span>
                                </div>
                                <div className="flex items-center gap-1">
                                  <Zap className="h-3 w-3" />
                                  <span>{metrics.avgTokens.toFixed(0)} tokens</span>
                                </div>
                                <div className="flex items-center gap-1">
                                  <DollarSign className="h-3 w-3" />
                                  <span>${metrics.avgCost.toFixed(4)}</span>
                                </div>
                                <div className="col-span-2">
                                  Success: {(metrics.successRate * 100).toFixed(1)}%
                                </div>
                              </div>
                            ) : (
                              <p className="text-xs text-gray-500">No data yet</p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="p-4 border-t bg-gray-50">
          <div className="flex justify-end">
            <Button variant="ghost" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}