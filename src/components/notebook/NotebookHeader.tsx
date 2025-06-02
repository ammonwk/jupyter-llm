import React, { useState } from 'react';
import { Play, Save, Download, Settings, Share } from 'lucide-react';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { HealthStatus } from '../ui/HealthStatus';
import { PythonStatus } from '../ui/PythonStatus';
import { ShareDialog } from './ShareDialog';
import { ExportDialog } from './ExportDialog';
import { useNotebookStore } from '../../stores/notebookStore';
import { ApiService } from '../../services/api';
import toast from 'react-hot-toast';

export const NotebookHeader: React.FC = () => {
  const [showShareDialog, setShowShareDialog] = useState(false);
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const { 
    notebookName, 
    notebookId,
    cells, 
    executeCells, 
    saveNotebook, 
    isDirty, 
    isSaving, 
    lastSaved 
  } = useNotebookStore();

  const handleRunAll = async () => {
    const executableCells = cells
      .filter(cell => cell.type === 'prompt' || cell.type === 'code')
      .map(cell => cell.id);
    await executeCells(executableCells);
  };

  const handleSave = async () => {
    await saveNotebook();
  };

  const handleExport = async (options: {
    format: 'json' | 'pdf' | 'csv' | 'ipynb';
    includeOutputs: boolean;
    includeVariables: boolean;
    title?: string;
  }) => {
    if (!notebookId) {
      toast.error('Please save the notebook before exporting');
      return;
    }

    setIsExporting(true);
    try {
      await ApiService.exportNotebook(notebookId, options);
      toast.success(`Notebook exported as ${options.format.toUpperCase()}`);
      setShowExportDialog(false);
    } catch (error) {
      console.error('Export failed:', error);
      toast.error('Failed to export notebook. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="bg-white border-b border-gray-200 px-6 py-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-semibold text-gray-900">
            {notebookName}
          </h1>
          <span className="text-sm text-gray-500">
            {cells.length} cells
          </span>
          {isSaving && (
            <span className="text-sm text-blue-600 font-medium">
              Saving...
            </span>
          )}
          {isDirty && !isSaving && (
            <span className="text-sm text-orange-600 font-medium">
              Auto-save pending
            </span>
          )}
          {lastSaved && !isDirty && !isSaving && (
            <span className="text-sm text-green-600">
              Saved {new Date(lastSaved).toLocaleTimeString()}
            </span>
          )}
          <HealthStatus />
          <PythonStatus />
        </div>
        
        <div className="flex items-center gap-2">
          <Button
            variant="primary"
            onClick={handleRunAll}
            className="gap-2"
            disabled={cells.length === 0}
          >
            <Play className="h-4 w-4" />
            Run All
          </Button>
          
          <IconButton 
            title="Save notebook"
            onClick={handleSave}
            disabled={isSaving || !isDirty}
          >
            <Save className="h-4 w-4" />
          </IconButton>

          <IconButton 
            title="Share notebook"
            onClick={() => setShowShareDialog(true)}
            disabled={!notebookId}
          >
            <Share className="h-4 w-4" />
          </IconButton>
          
          <IconButton 
            title="Export notebook"
            onClick={() => setShowExportDialog(true)}
            disabled={!notebookId || isExporting}
          >
            <Download className="h-4 w-4" />
          </IconButton>
          
          <IconButton title="Settings">
            <Settings className="h-4 w-4" />
          </IconButton>
        </div>

        <ShareDialog 
          isOpen={showShareDialog}
          onClose={() => setShowShareDialog(false)}
        />
        
        <ExportDialog
          isOpen={showExportDialog}
          onClose={() => setShowExportDialog(false)}
          onExport={handleExport}
          notebookName={notebookName}
          isExporting={isExporting}
        />
      </div>
    </div>
  );
};