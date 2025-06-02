import { useState, useEffect } from 'react';
import { Clock, GitBranch, Play, Trash2, CheckCircle } from 'lucide-react';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { formatTimestamp } from '../../utils/formatTime';

interface PromptVersion {
  id: string;
  cellId: string;
  versionNumber: number;
  content: string;
  isActive: boolean;
  createdAt: number;
  metadata: {
    name?: string;
    description?: string;
    tags?: string[];
  };
}

interface PromptVersionsProps {
  cellId: string;
  currentContent: string;
  onVersionSelect: (version: PromptVersion) => void;
  onCreateABTest: (versions: PromptVersion[]) => void;
}

export function PromptVersions({ 
  cellId, 
  currentContent, 
  onVersionSelect,
  onCreateABTest 
}: PromptVersionsProps) {
  const [versions, setVersions] = useState<PromptVersion[]>([]);
  const [selectedVersions, setSelectedVersions] = useState<Set<string>>(new Set());
  const [showCreateVersion, setShowCreateVersion] = useState(false);
  const [newVersionName, setNewVersionName] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadVersions();
  }, [cellId]);

  const loadVersions = async () => {
    try {
      const response = await fetch(`/api/prompt-versions/cells/${cellId}/versions`);
      if (response.ok) {
        const data = await response.json();
        setVersions(data);
      }
    } catch (error) {
      console.error('Failed to load versions:', error);
    }
  };

  const createVersion = async () => {
    if (!newVersionName.trim()) return;

    setLoading(true);
    try {
      const response = await fetch(`/api/prompt-versions/cells/${cellId}/versions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content: currentContent,
          metadata: {
            name: newVersionName,
            description: `Version created at ${new Date().toLocaleString()}`
          }
        }),
      });

      if (response.ok) {
        await loadVersions();
        setNewVersionName('');
        setShowCreateVersion(false);
      }
    } catch (error) {
      console.error('Failed to create version:', error);
    } finally {
      setLoading(false);
    }
  };

  const activateVersion = async (versionId: string) => {
    try {
      const response = await fetch(
        `/api/prompt-versions/cells/${cellId}/versions/${versionId}/activate`,
        { method: 'PUT' }
      );

      if (response.ok) {
        await loadVersions();
        const version = versions.find(v => v.id === versionId);
        if (version) {
          onVersionSelect(version);
        }
      }
    } catch (error) {
      console.error('Failed to activate version:', error);
    }
  };

  const deleteVersion = async (versionId: string) => {
    try {
      const response = await fetch(`/api/prompt-versions/versions/${versionId}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        await loadVersions();
      }
    } catch (error) {
      console.error('Failed to delete version:', error);
    }
  };

  const toggleVersionSelection = (versionId: string) => {
    const newSelected = new Set(selectedVersions);
    if (newSelected.has(versionId)) {
      newSelected.delete(versionId);
    } else {
      newSelected.add(versionId);
    }
    setSelectedVersions(newSelected);
  };

  const handleCreateABTest = () => {
    const selectedVersionsArray = versions.filter(v => selectedVersions.has(v.id));
    onCreateABTest(selectedVersionsArray);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <GitBranch className="h-5 w-5 text-gray-500" />
          <h3 className="font-medium">Prompt Versions</h3>
        </div>
        <div className="flex items-center gap-2">
          {selectedVersions.size >= 2 && (
            <Button
              size="sm"
              onClick={handleCreateABTest}
              className="gap-2"
            >
              <Play className="h-4 w-4" />
              A/B Test ({selectedVersions.size})
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setShowCreateVersion(true)}
          >
            Save Version
          </Button>
        </div>
      </div>

      {showCreateVersion && (
        <div className="p-4 border rounded-lg bg-gray-50">
          <h4 className="font-medium mb-3">Create New Version</h4>
          <input
            type="text"
            value={newVersionName}
            onChange={(e) => setNewVersionName(e.target.value)}
            placeholder="Version name (e.g., 'More detailed', 'Shorter format')"
            className="w-full px-3 py-2 border rounded-md mb-3"
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={createVersion}
              disabled={loading || !newVersionName.trim()}
            >
              {loading ? 'Creating...' : 'Create Version'}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setShowCreateVersion(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}

      <div className="space-y-2 max-h-96 overflow-y-auto">
        {versions.length === 0 ? (
          <p className="text-sm text-gray-500 py-8 text-center">
            No versions saved yet. Create a version to start A/B testing.
          </p>
        ) : (
          versions.map((version) => (
            <div
              key={version.id}
              className={`p-3 border rounded-lg transition-colors ${
                version.isActive 
                  ? 'border-green-200 bg-green-50' 
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selectedVersions.has(version.id)}
                    onChange={() => toggleVersionSelection(version.id)}
                    className="rounded"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm">
                        {version.metadata.name || `Version ${version.versionNumber}`}
                      </span>
                      {version.isActive && (
                        <CheckCircle className="h-4 w-4 text-green-600" />
                      )}
                    </div>
                    <div className="flex items-center gap-4 text-xs text-gray-500">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatTimestamp(version.createdAt)}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {!version.isActive && (
                    <IconButton
                      size="sm"
                      onClick={() => activateVersion(version.id)}
                      title="Activate this version"
                    >
                      <Play className="h-3 w-3" />
                    </IconButton>
                  )}
                  <IconButton
                    size="sm"
                    variant="ghost"
                    onClick={() => deleteVersion(version.id)}
                    title="Delete version"
                  >
                    <Trash2 className="h-3 w-3" />
                  </IconButton>
                </div>
              </div>
              <div className="text-xs text-gray-600 bg-white p-2 rounded border">
                {version.content.length > 200 
                  ? `${version.content.slice(0, 200)}...`
                  : version.content
                }
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}