import React from 'react';
import { Play, Trash2, MoreVertical, Code, Type, FileText, ChevronUp, ChevronDown, GitBranch } from 'lucide-react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { IconButton } from '../ui/IconButton';
import { useNotebookStore } from '../../stores/notebookStore';
import type { Cell } from '../../types/notebook';

interface CellToolbarProps {
  cell: Cell;
  cellIndex: number;
  onToggleABTest?: () => void;
}

export const CellToolbar: React.FC<CellToolbarProps> = ({ cell, cellIndex, onToggleABTest }) => {
  const { deleteCell, executeCell, moveCell, cells } = useNotebookStore();
  const isFirstCell = cellIndex === 0;
  const isLastCell = cellIndex === cells.length - 1;

  const handleExecute = () => {
    executeCell(cell.id);
  };

  const handleDelete = () => {
    deleteCell(cell.id);
  };

  const handleMoveUp = () => {
    if (!isFirstCell) {
      moveCell(cellIndex, cellIndex - 1);
    }
  };

  const handleMoveDown = () => {
    if (!isLastCell) {
      moveCell(cellIndex, cellIndex + 1);
    }
  };

  const getCellIcon = () => {
    switch (cell.type) {
      case 'prompt':
        return <FileText className="h-4 w-4" />;
      case 'code':
        return <Code className="h-4 w-4" />;
      case 'markdown':
        return <Type className="h-4 w-4" />;
    }
  };

  return (
    <div className="flex items-center gap-1">
      <div className="flex items-center gap-1 text-gray-500">
        {getCellIcon()}
        <span className="text-xs font-medium uppercase">
          {cell.type === 'code' ? 'Python' : cell.type}
        </span>
      </div>
      
      <div className="flex-1" />
      
      {cell.type === 'prompt' && onToggleABTest && (
        <IconButton
          size="sm"
          onClick={onToggleABTest}
          title="A/B Testing & Versions"
          variant="ghost"
        >
          <GitBranch className="h-4 w-4" />
        </IconButton>
      )}

      {(cell.type === 'prompt' || cell.type === 'code') && (
        <IconButton
          size="sm"
          variant="primary"
          onClick={handleExecute}
          title="Run cell"
          disabled={cell.executionState === 'running'}
        >
          <Play className="h-4 w-4" />
        </IconButton>
      )}
      
      <IconButton
        size="sm"
        onClick={handleMoveUp}
        disabled={isFirstCell}
        title="Move up"
      >
        <ChevronUp className="h-4 w-4" />
      </IconButton>
      
      <IconButton
        size="sm"
        onClick={handleMoveDown}
        disabled={isLastCell}
        title="Move down"
      >
        <ChevronDown className="h-4 w-4" />
      </IconButton>
      
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <IconButton size="sm" title="More options">
            <MoreVertical className="h-4 w-4" />
          </IconButton>
        </DropdownMenu.Trigger>
        
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            className="min-w-[160px] bg-white rounded-md shadow-lg border border-gray-200 p-1"
            sideOffset={5}
          >
            <DropdownMenu.Item
              className="text-sm px-3 py-2 outline-none cursor-pointer hover:bg-gray-100 rounded flex items-center gap-2"
              onClick={() => executeCell(cell.id)}
              disabled={cell.type === 'markdown'}
            >
              <Play className="h-4 w-4" />
              Run Cell
            </DropdownMenu.Item>
            
            <DropdownMenu.Separator className="h-px bg-gray-200 my-1" />
            
            <DropdownMenu.Item
              className="text-sm px-3 py-2 outline-none cursor-pointer hover:bg-red-50 text-red-600 rounded flex items-center gap-2"
              onClick={handleDelete}
            >
              <Trash2 className="h-4 w-4" />
              Delete Cell
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  );
};