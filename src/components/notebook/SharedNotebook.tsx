import React, { useState, useEffect } from 'react';
import { Copy, ExternalLink, AlertCircle, ArrowLeft } from 'lucide-react';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { CellOutput } from '../cells/CellOutput';
import { ApiService, NotebookData } from '../../services/api';
// import { useNotebookStore } from '../../stores/notebookStore';
import ReactMarkdown from 'react-markdown';
import { cn } from '../../utils/cn';

interface SharedNotebookProps {
  notebookId: string;
}

export const SharedNotebook: React.FC<SharedNotebookProps> = ({ notebookId }) => {
  const [notebook, setNotebook] = useState<NotebookData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  // const { duplicateNotebook } = useNotebookStore();

  useEffect(() => {
    const loadSharedNotebook = async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await ApiService.getSharedNotebook(notebookId);
        setNotebook(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load notebook');
      } finally {
        setLoading(false);
      }
    };

    loadSharedNotebook();
  }, [notebookId]);

  const handleCopyToMyNotebooks = async () => {
    if (!notebook) return;
    
    try {
      await ApiService.duplicateNotebook(notebook.id, `${notebook.name} (Copy)`);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
      
      // Navigate to the copied notebook
      window.location.href = '/';
    } catch (error) {
      console.error('Failed to copy notebook:', error);
    }
  };

  const handleBackToApp = () => {
    window.location.href = '/';
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading shared notebook...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md">
          <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <h1 className="text-xl font-semibold text-gray-900 mb-2">
            Unable to Load Notebook
          </h1>
          <p className="text-gray-600 mb-6">{error}</p>
          <Button onClick={handleBackToApp} className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            Back to App
          </Button>
        </div>
      </div>
    );
  }

  if (!notebook) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <IconButton onClick={handleBackToApp} title="Back to app">
              <ArrowLeft className="h-4 w-4" />
            </IconButton>
            <div>
              <h1 className="text-xl font-semibold text-gray-900">
                {notebook.name}
              </h1>
              {notebook.description && (
                <p className="text-sm text-gray-600 mt-1">
                  {notebook.description}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <ExternalLink className="h-4 w-4" />
              <span>Shared notebook</span>
            </div>
          </div>
          
          <Button onClick={handleCopyToMyNotebooks} className="gap-2">
            <Copy className="h-4 w-4" />
            {copied ? 'Copied!' : 'Copy to My Notebooks'}
          </Button>
        </div>
      </div>

      {/* Notebook content */}
      <div className="max-w-4xl mx-auto px-6 py-8">
        {notebook.cells.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500">This notebook is empty.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {notebook.cells.map((cell) => (
              <div
                key={cell.id}
                className="border border-gray-200 rounded-lg bg-white overflow-hidden"
              >
                <div className="flex items-center gap-2 px-4 py-2 border-b border-gray-100 bg-gray-50">
                  <span className="text-sm text-gray-500 font-mono min-w-[60px]">
                    [{cell.executionCount ?? ' '}]
                  </span>
                  <div className="flex items-center gap-2 text-xs text-gray-500 uppercase font-medium">
                    {cell.type === 'prompt' && <span>Prompt</span>}
                    {cell.type === 'code' && <span>Code</span>}
                    {cell.type === 'markdown' && <span>Markdown</span>}
                  </div>
                </div>
                
                <div className="p-4">
                  {cell.type === 'markdown' ? (
                    <div className="prose prose-sm max-w-none">
                      <ReactMarkdown>{cell.content}</ReactMarkdown>
                    </div>
                  ) : (
                    <pre className={cn(
                      "whitespace-pre-wrap font-mono text-sm",
                      cell.type === 'prompt' ? "text-gray-900" : "text-gray-800"
                    )}>
                      {cell.content}
                    </pre>
                  )}
                  
                  {cell.outputs.length > 0 && (
                    <div className="mt-4">
                      <CellOutput outputs={cell.outputs} />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="border-t border-gray-200 bg-white px-6 py-4 mt-12">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <p className="text-sm text-gray-600">
            This is a shared, read-only view. Copy to your notebooks to edit and run.
          </p>
          <div className="text-sm text-gray-500">
            {notebook.cells.length} cells • Last updated {new Date(notebook.updatedAt).toLocaleDateString()}
          </div>
        </div>
      </div>
    </div>
  );
};