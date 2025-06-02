import React from 'react';
import ReactMarkdown from 'react-markdown';
import { AlertCircle, RefreshCw } from 'lucide-react';
import type { CellOutput as CellOutputType } from '../../types/notebook';
import { cn } from '../../utils/cn';
import { Button } from '../ui/Button';
import { useNotebookStore } from '../../stores/notebookStore';

interface CellOutputProps {
  outputs: CellOutputType[];
  cellId?: string;
}

export const CellOutput: React.FC<CellOutputProps> = ({ outputs, cellId }) => {
  const { executeCell } = useNotebookStore();
  
  if (outputs.length === 0) return null;

  const handleRetry = () => {
    if (cellId) {
      executeCell(cellId);
    }
  };

  return (
    <div className="mt-2 space-y-2">
      {outputs.map((output, index) => (
        <div
          key={index}
          className={cn(
            'p-4 rounded-md text-sm',
            output.type === 'error'
              ? 'bg-red-50 border border-red-200 text-red-800'
              : 'bg-gray-50 border border-gray-200'
          )}
        >
          {output.type === 'error' && (
            <div className="flex items-center gap-2 mb-2">
              <AlertCircle className="h-4 w-4" />
              <span className="font-medium">Error</span>
            </div>
          )}
          
          {output.type === 'result' ? (
            <div className="prose prose-sm max-w-none">
              <ReactMarkdown>
                {output.content}
              </ReactMarkdown>
            </div>
          ) : (
            <pre className="whitespace-pre-wrap font-mono">{output.content}</pre>
          )}
          
          {output.timestamp && (
            <div className="mt-2 flex items-center justify-between">
              <div className="text-xs text-gray-500">
                {new Date(output.timestamp).toLocaleTimeString()}
              </div>
              {output.type === 'error' && cellId && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={handleRetry}
                  className="gap-1 text-xs"
                >
                  <RefreshCw className="h-3 w-3" />
                  Retry
                </Button>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};