import React from 'react';
import { NotebookCell } from '../cells/NotebookCell';
import { AddCellButtons } from './AddCellButtons';
import { useNotebookStore } from '../../stores/notebookStore';

export const Notebook: React.FC = () => {
  const { cells } = useNotebookStore();

  return (
    <div className="max-w-4xl mx-auto px-6 py-8">
      {cells.length === 0 ? (
        <div className="text-center py-12">
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            Welcome to your new notebook!
          </h3>
          <p className="text-gray-600 mb-6">
            Start by adding a cell to begin building your prompt engineering workflow.
          </p>
          <AddCellButtons />
        </div>
      ) : (
        <div className="space-y-0">
          <AddCellButtons position={0} />
          
          {cells.map((cell, index) => (
            <React.Fragment key={cell.id}>
              <NotebookCell cell={cell} cellIndex={index} />
              <AddCellButtons position={index + 1} />
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
};