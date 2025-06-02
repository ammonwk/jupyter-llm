import { useEffect, useRef } from 'react';
import { useNotebookStore } from '../stores/notebookStore';

export const useAutoSave = (delay: number = 3000) => {
  const { isDirty, saveNotebook, notebookId } = useNotebookStore();
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    // Clear existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Only auto-save if:
    // 1. There are unsaved changes (isDirty)
    // 2. We have a notebook ID (not a new unsaved notebook)
    if (isDirty && notebookId) {
      timeoutRef.current = setTimeout(() => {
        saveNotebook(true); // Pass true to indicate auto-save
      }, delay);
    }

    // Cleanup
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [isDirty, notebookId, saveNotebook, delay]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);
};