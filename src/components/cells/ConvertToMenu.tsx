import React, { useState } from 'react';
import { Code, Type, FileText, ArrowUpDown, AlertTriangle } from 'lucide-react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import * as AlertDialog from '@radix-ui/react-alert-dialog';
import { IconButton } from '../ui/IconButton';
import { useNotebookStore } from '../../stores/notebookStore';
import type { Cell, CellType } from '../../types/notebook';

interface ConvertToMenuProps {
  cell: Cell;
}

interface CellTypeOption {
  type: CellType;
  label: string;
  icon: React.ElementType;
  description: string;
}

const cellTypeOptions: CellTypeOption[] = [
  {
    type: 'prompt',
    label: 'Prompt',
    icon: FileText,
    description: 'AI prompt for LLM execution'
  },
  {
    type: 'code',
    label: 'Code',
    icon: Code,
    description: 'Python code execution'
  },
  {
    type: 'markdown',
    label: 'Markdown',
    icon: Type,
    description: 'Rich text documentation'
  }
];

export const ConvertToMenu: React.FC<ConvertToMenuProps> = ({ cell }) => {
  const { convertCellType } = useNotebookStore();
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [pendingConversion, setPendingConversion] = useState<CellType | null>(null);

  const needsConfirmation = (newType: CellType): boolean => {
    // Confirm if converting away from code cell with outputs
    if (cell.type === 'code' && cell.outputs.length > 0 && newType !== 'code') {
      return true;
    }
    
    // Confirm if converting away from prompt cell with outputs
    if (cell.type === 'prompt' && cell.outputs.length > 0 && newType !== 'prompt') {
      return true;
    }
    
    return false;
  };

  const handleConvert = (newType: CellType) => {
    if (cell.type === newType) return;

    if (needsConfirmation(newType)) {
      setPendingConversion(newType);
      setShowConfirmDialog(true);
    } else {
      convertCellType(cell.id, newType);
    }
  };

  const handleConfirmConversion = () => {
    if (pendingConversion) {
      convertCellType(cell.id, pendingConversion);
      setPendingConversion(null);
    }
    setShowConfirmDialog(false);
  };

  const handleCancelConversion = () => {
    setPendingConversion(null);
    setShowConfirmDialog(false);
  };

  const currentOption = cellTypeOptions.find(option => option.type === cell.type);
  const availableOptions = cellTypeOptions.filter(option => option.type !== cell.type);

  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <IconButton 
            size="sm" 
            title="Convert cell type"
            variant="ghost"
            className="flex items-center gap-1 px-2 min-w-0"
          >
            {currentOption && <currentOption.icon className="h-4 w-4" />}
            <ArrowUpDown className="h-3 w-3 opacity-60" />
          </IconButton>
        </DropdownMenu.Trigger>
        
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            className="min-w-[200px] bg-white rounded-md shadow-lg border border-gray-200 p-1 z-50"
            sideOffset={5}
            align="end"
          >
            <DropdownMenu.Label className="text-xs text-gray-500 px-3 py-2 font-medium uppercase tracking-wide">
              Convert to
            </DropdownMenu.Label>
            
            <DropdownMenu.Separator className="h-px bg-gray-200 my-1" />
            
            {availableOptions.map((option) => {
              const Icon = option.icon;
              const willLoseOutputs = needsConfirmation(option.type);
              
              return (
                <DropdownMenu.Item
                  key={option.type}
                  className="text-sm px-3 py-2 outline-none cursor-pointer hover:bg-gray-100 rounded flex items-start gap-3"
                  onClick={() => handleConvert(option.type)}
                >
                  <Icon className="h-4 w-4 mt-0.5 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{option.label}</span>
                      {willLoseOutputs && (
                        <AlertTriangle className="h-3 w-3 text-amber-500" />
                      )}
                    </div>
                    <div className="text-xs text-gray-500 mt-0.5">
                      {option.description}
                    </div>
                  </div>
                </DropdownMenu.Item>
              );
            })}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>

      {/* Confirmation Dialog */}
      <AlertDialog.Root open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="fixed inset-0 bg-black/50 z-50" />
          <AlertDialog.Content className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-white rounded-lg shadow-lg border border-gray-200 p-6 w-full max-w-md z-50">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-500 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <AlertDialog.Title className="text-lg font-semibold text-gray-900 mb-2">
                  Convert Cell Type
                </AlertDialog.Title>
                <AlertDialog.Description className="text-sm text-gray-600 mb-4">
                  Converting this cell will clear its outputs and execution state. 
                  The cell content will be preserved, but you'll lose any generated results.
                </AlertDialog.Description>
                
                <div className="flex justify-end gap-3">
                  <AlertDialog.Cancel asChild>
                    <button
                      onClick={handleCancelConversion}
                      className="px-3 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
                    >
                      Cancel
                    </button>
                  </AlertDialog.Cancel>
                  <AlertDialog.Action asChild>
                    <button
                      onClick={handleConfirmConversion}
                      className="px-3 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors"
                    >
                      Convert
                    </button>
                  </AlertDialog.Action>
                </div>
              </div>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </>
  );
};