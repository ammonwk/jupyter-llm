import React from 'react';
import { Code, FileText, Type } from 'lucide-react';
import { Button } from '../ui/Button';
import { useNotebookStore } from '../../stores/notebookStore';
import type { CellType } from '../../types/notebook';

interface AddCellButtonsProps {
  position?: number;
}

export const AddCellButtons: React.FC<AddCellButtonsProps> = ({ position }) => {
  const { addCell } = useNotebookStore();

  const handleAddCell = (type: CellType) => {
    addCell(type, position);
  };

  return (
    <div className="flex items-center justify-center gap-2 py-4 opacity-0 hover:opacity-100 transition-opacity">
      <Button
        size="sm"
        variant="secondary"
        onClick={() => handleAddCell('prompt')}
        className="gap-2"
      >
        <FileText className="h-4 w-4" />
        Prompt
      </Button>
      
      <Button
        size="sm"
        variant="secondary"
        onClick={() => handleAddCell('code')}
        className="gap-2"
        title="Add Python code cell"
      >
        <Code className="h-4 w-4" />
        Python
      </Button>
      
      <Button
        size="sm"
        variant="secondary"
        onClick={() => handleAddCell('markdown')}
        className="gap-2"
      >
        <Type className="h-4 w-4" />
        Markdown
      </Button>
    </div>
  );
};