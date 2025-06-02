import { useEffect } from 'react';
import { useNotebookStore } from '../stores/notebookStore';

export const useKeyboardShortcuts = (onOpenCommandPalette?: () => void) => {
  const { saveNotebook, executeCell, activeCell, addCell, duplicateCell, toggleCellFold, convertCellType } = useNotebookStore();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Ctrl/Cmd + K to open command palette
      if ((event.ctrlKey || event.metaKey) && event.key === 'k') {
        event.preventDefault();
        onOpenCommandPalette?.();
        return;
      }

      // Ctrl/Cmd + S to save
      if ((event.ctrlKey || event.metaKey) && event.key === 's') {
        event.preventDefault();
        saveNotebook();
        return;
      }

      // Ctrl/Cmd + D to duplicate current cell
      if ((event.ctrlKey || event.metaKey) && event.key === 'd' && activeCell) {
        event.preventDefault();
        duplicateCell(activeCell);
        return;
      }

      // Shift + Enter to run current cell
      if (event.shiftKey && event.key === 'Enter' && activeCell) {
        event.preventDefault();
        executeCell(activeCell);
        return;
      }

      // Ctrl/Cmd + Enter to add new cell below
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        addCell('prompt');
        return;
      }

      // Alt + M to add markdown cell
      if (event.altKey && event.key === 'm') {
        event.preventDefault();
        addCell('markdown');
        return;
      }

      // Alt + C to add code cell
      if (event.altKey && event.key === 'c') {
        event.preventDefault();
        addCell('code');
        return;
      }

      // Ctrl/Cmd + ArrowUp to fold current cell
      if ((event.ctrlKey || event.metaKey) && event.key === 'ArrowUp' && activeCell) {
        event.preventDefault();
        toggleCellFold(activeCell);
        return;
      }

      // Ctrl/Cmd + ArrowDown to fold current cell (same as ArrowUp for simplicity)
      if ((event.ctrlKey || event.metaKey) && event.key === 'ArrowDown' && activeCell) {
        event.preventDefault();
        toggleCellFold(activeCell);
        return;
      }

      // Ctrl/Cmd + Shift + P to convert current cell to prompt
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key === 'P' && activeCell) {
        event.preventDefault();
        convertCellType(activeCell, 'prompt');
        return;
      }

      // Ctrl/Cmd + Shift + C to convert current cell to code
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key === 'C' && activeCell) {
        event.preventDefault();
        convertCellType(activeCell, 'code');
        return;
      }

      // Ctrl/Cmd + Shift + M to convert current cell to markdown
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key === 'M' && activeCell) {
        event.preventDefault();
        convertCellType(activeCell, 'markdown');
        return;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [saveNotebook, executeCell, activeCell, addCell, duplicateCell, toggleCellFold, convertCellType]);
};