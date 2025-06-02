import React from 'react';
import ReactMarkdown from 'react-markdown';
import { AlertCircle } from 'lucide-react';
import type { CellOutput as CellOutputType } from '../../types/notebook';
import { cn } from '../../utils/cn';

interface CellOutputProps {
  outputs: CellOutputType[];
}

export const CellOutput: React.FC<CellOutputProps> = ({ outputs }) => {
  if (outputs.length === 0) return null;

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
            <div className="mt-2 text-xs text-gray-500">
              {new Date(output.timestamp).toLocaleTimeString()}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};