import React, { useState } from 'react';
import { cn } from '../../utils/cn';
import { CellToolbar } from './CellToolbar';
import { CellEditor } from './CellEditor';
import { CellOutput } from './CellOutput';
import { ABTestPanel } from './ABTestPanel';
import { useNotebookStore } from '../../stores/notebookStore';
import type { Cell } from '../../types/notebook';
import { Loader2 } from 'lucide-react';

interface NotebookCellProps {
  cell: Cell;
  cellIndex: number;
}

export const NotebookCell: React.FC<NotebookCellProps> = ({ cell, cellIndex }) => {
  const { updateCell, setActiveCell, activeCell } = useNotebookStore();
  const [showABTest, setShowABTest] = useState(false);
  const isActive = activeCell === cell.id;

  const handleContentChange = (content: string) => {
    updateCell(cell.id, { content });
  };

  const handleFocus = () => {
    setActiveCell(cell.id);
  };

  const getStatusColor = () => {
    // Different default colors for code cells
    if (cell.type === 'code') {
      switch (cell.executionState) {
        case 'running':
          return 'border-purple-500 bg-purple-50/50';
        case 'completed':
          return 'border-purple-500';
        case 'error':
          return 'border-red-500';
        default:
          return 'border-purple-300';
      }
    }
    
    switch (cell.executionState) {
      case 'running':
        return 'border-blue-500 bg-blue-50/50';
      case 'completed':
        return 'border-green-500';
      case 'error':
        return 'border-red-500';
      default:
        return 'border-gray-300';
    }
  };

  return (
    <div
      className={cn(
        'group relative border-l-4 transition-all duration-200 mb-2',
        'hover:shadow-sm',
        getStatusColor(),
        isActive && 'shadow-md ring-2 ring-blue-500/20'
      )}
      onClick={handleFocus}
      data-cell-type={cell.type}
    >
      <div className="bg-white rounded-r-lg overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-2 border-b border-gray-100">
          <div className="flex items-center gap-2 min-w-[60px]">
            {cell.executionState === 'running' ? (
              <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
            ) : (
              <span className="text-sm text-gray-500 font-mono">
                [{cell.executionCount ?? ' '}]
              </span>
            )}
          </div>
          
          <CellToolbar 
            cell={cell} 
            cellIndex={cellIndex} 
            onToggleABTest={() => setShowABTest(!showABTest)}
          />
        </div>
        
        <div className="relative">
          <CellEditor
            cell={cell}
            isActive={isActive}
            onChange={handleContentChange}
            onFocus={handleFocus}
          />
          
          {cell.outputs.length > 0 && (
            <div className="px-4 pb-4">
              <CellOutput outputs={cell.outputs} />
            </div>
          )}
        </div>

        {/* A/B Testing Panel */}
        <ABTestPanel 
          cell={cell} 
          isOpen={showABTest} 
          onClose={() => setShowABTest(false)} 
        />
      </div>
    </div>
  );
};