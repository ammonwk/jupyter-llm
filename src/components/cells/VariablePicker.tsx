import React, { useState, useEffect, useRef } from 'react';
import { Variable } from 'lucide-react';
import { useNotebookStore } from '../../stores/notebookStore';
import { cn } from '../../utils/cn';

interface VariablePickerProps {
  isOpen: boolean;
  position: { top: number; left: number };
  searchQuery: string;
  onSelect: (variableName: string) => void;
  onClose: () => void;
}

export const VariablePicker: React.FC<VariablePickerProps> = ({
  isOpen,
  position,
  searchQuery,
  onSelect,
  onClose,
}) => {
  const { variables, cells } = useNotebookStore();
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Filter variables based on search query
  const filteredVariables = variables.filter((variable) =>
    variable.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Get cell content preview for a variable
  const getCellPreview = (cellId: string): string => {
    const cell = cells.find(c => c.id === cellId);
    if (!cell) return '';
    
    const output = cell.outputs.find(o => o.type === 'result')?.content || '';
    return output.slice(0, 50) + (output.length > 50 ? '...' : '');
  };

  // Get variable type for display
  const getVariableType = (value: unknown): string => {
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    if (Array.isArray(value)) return 'array';
    return typeof value;
  };

  // Handle keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setSelectedIndex((prev) => 
            prev < filteredVariables.length - 1 ? prev + 1 : 0
          );
          break;
        case 'ArrowUp':
          e.preventDefault();
          setSelectedIndex((prev) => 
            prev > 0 ? prev - 1 : filteredVariables.length - 1
          );
          break;
        case 'Enter':
        case 'Tab':
          e.preventDefault();
          if (filteredVariables[selectedIndex]) {
            onSelect(filteredVariables[selectedIndex].name);
          }
          break;
        case 'Escape':
          e.preventDefault();
          onClose();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filteredVariables, selectedIndex, onSelect, onClose]);

  // Reset selected index when search query changes
  useEffect(() => {
    setSelectedIndex(0);
  }, [searchQuery]);

  // Handle clicks outside the dropdown
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    // Delay to prevent immediate close on open
    setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside);
    }, 0);

    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      ref={dropdownRef}
      className="absolute z-50 bg-white rounded-lg shadow-lg border border-gray-200 py-2 max-h-64 overflow-y-auto min-w-[250px]"
      style={{
        top: position.top,
        left: position.left,
      }}
    >
      {filteredVariables.length === 0 ? (
        <div className="px-4 py-3 text-center">
          <Variable className="h-8 w-8 text-gray-300 mx-auto mb-2" />
          <p className="text-sm text-gray-500">
            {searchQuery ? 'No matching variables' : 'No variables available'}
          </p>
          <p className="text-xs text-gray-400 mt-1">
            Execute cells to create variables
          </p>
        </div>
      ) : (
        <div className="py-1">
          {filteredVariables.map((variable, index) => {
            const preview = getCellPreview(variable.cellId);
            const isSelected = index === selectedIndex;

            return (
              <div
                key={variable.name}
                className={cn(
                  'px-3 py-2 cursor-pointer transition-colors',
                  isSelected ? 'bg-blue-50' : 'hover:bg-gray-50'
                )}
                onClick={() => onSelect(variable.name)}
                onMouseEnter={() => setSelectedIndex(index)}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Variable className="h-3 w-3 text-blue-500 flex-shrink-0 mt-0.5" />
                      <span className="font-mono text-sm font-medium text-blue-600">
                        {variable.name}
                      </span>
                      <span className="text-xs text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">
                        {getVariableType(variable.value)}
                      </span>
                    </div>
                    {preview && (
                      <p className="text-xs text-gray-600 mt-1 truncate pl-5">
                        {preview}
                      </p>
                    )}
                  </div>
                  <span className="text-xs text-gray-400 flex-shrink-0">
                    Cell {variable.cellId.slice(0, 6)}
                  </span>
                </div>
              </div>
            );
          })}
          <div className="border-t border-gray-100 mt-2 pt-2 px-3">
            <p className="text-xs text-gray-400">
              <kbd className="px-1 py-0.5 bg-gray-100 rounded text-xs">↑↓</kbd> Navigate
              {' '}
              <kbd className="px-1 py-0.5 bg-gray-100 rounded text-xs">Enter</kbd> Select
              {' '}
              <kbd className="px-1 py-0.5 bg-gray-100 rounded text-xs">Esc</kbd> Close
            </p>
          </div>
        </div>
      )}
    </div>
  );
};