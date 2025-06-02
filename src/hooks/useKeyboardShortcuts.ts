import { useEffect } from 'react';
import { useNotebookStore } from '../stores/notebookStore';

export const useKeyboardShortcuts = () => {
  const { saveNotebook, executeCell, activeCell, addCell } = useNotebookStore();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Ctrl/Cmd + S to save
      if ((event.ctrlKey || event.metaKey) && event.key === 's') {
        event.preventDefault();
        saveNotebook();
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
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [saveNotebook, executeCell, activeCell, addCell]);
};