import { useState } from 'react';
import { GitBranch, X } from 'lucide-react';
import { IconButton } from '../ui/IconButton';
import { PromptVersions } from '../ab-testing/PromptVersions';
import { ABTestDialog } from '../ab-testing/ABTestDialog';
import { useNotebookStore } from '../../stores/notebookStore';
import type { Cell } from '../../types/notebook';

interface ABTestPanelProps {
  cell: Cell;
  isOpen: boolean;
  onClose: () => void;
}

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

export function ABTestPanel({ cell, isOpen, onClose }: ABTestPanelProps) {
  const [showABTestDialog, setShowABTestDialog] = useState(false);
  const [selectedVersions, setSelectedVersions] = useState<PromptVersion[]>([]);
  const { notebookId, updateCell } = useNotebookStore();

  if (!isOpen || cell.type !== 'prompt') return null;

  const handleVersionSelect = (version: PromptVersion) => {
    updateCell(cell.id, { content: version.content });
  };

  const handleCreateABTest = (versions: PromptVersion[]) => {
    setSelectedVersions(versions);
    setShowABTestDialog(true);
  };

  const handleTestCreated = () => {
    setShowABTestDialog(false);
    setSelectedVersions([]);
  };

  return (
    <>
      <div className="border-t border-gray-200 bg-gray-50 p-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <GitBranch className="h-5 w-5 text-gray-600" />
            <h3 className="font-medium text-gray-900">A/B Testing & Versions</h3>
          </div>
          <IconButton size="sm" onClick={onClose}>
            <X className="h-4 w-4" />
          </IconButton>
        </div>

        <PromptVersions
          cellId={cell.id}
          currentContent={cell.content}
          onVersionSelect={handleVersionSelect}
          onCreateABTest={handleCreateABTest}
        />
      </div>

      {showABTestDialog && notebookId && (
        <ABTestDialog
          isOpen={showABTestDialog}
          onClose={() => setShowABTestDialog(false)}
          notebookId={notebookId}
          cellId={cell.id}
          selectedVersions={selectedVersions}
          onTestCreated={handleTestCreated}
        />
      )}
    </>
  );
}