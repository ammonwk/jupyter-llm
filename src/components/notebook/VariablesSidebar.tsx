import React from 'react';
import { Variable, X } from 'lucide-react';
import { IconButton } from '../ui/IconButton';
import { useNotebookStore } from '../../stores/notebookStore';

interface VariablesSidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export const VariablesSidebar: React.FC<VariablesSidebarProps> = ({ isOpen, onClose }) => {
  const { variables } = useNotebookStore();

  if (!isOpen) return null;

  return (
    <div className="fixed right-0 top-0 h-full w-80 bg-white border-l border-gray-200 shadow-lg z-50">
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Variable className="h-5 w-5" />
            <h2 className="font-semibold">Variables</h2>
          </div>
          <IconButton size="sm" onClick={onClose}>
            <X className="h-4 w-4" />
          </IconButton>
        </div>
      </div>
      
      <div className="p-4">
        {variables.length === 0 ? (
          <div className="text-center py-8">
            <Variable className="h-12 w-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500 text-sm">
              No variables available yet.
            </p>
            <p className="text-gray-400 text-xs mt-1">
              Execute cells to create variables.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {variables.map((variable, index) => (
              <div
                key={index}
                className="p-3 bg-gray-50 rounded-lg border"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-sm font-medium text-blue-600">
                    {variable.name}
                  </span>
                  <span className="text-xs text-gray-500">
                    Cell {variable.cellId.slice(0, 8)}...
                  </span>
                </div>
                <div className="text-xs text-gray-700 bg-white p-2 rounded border max-h-32 overflow-y-auto">
                  <pre className="whitespace-pre-wrap">
                    {typeof variable.value === 'string' 
                      ? variable.value.slice(0, 200) + (variable.value.length > 200 ? '...' : '')
                      : JSON.stringify(variable.value, null, 2)
                    }
                  </pre>
                </div>
                <div className="mt-2 text-xs text-gray-500">
                  Use <code className="bg-gray-200 px-1 rounded">{'{{' + variable.name + '}}'}</code> in cells
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};