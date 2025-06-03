import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { v4 as uuidv4 } from 'uuid';
import type { Cell, CellType, Variable } from '../types/notebook';
import { ErrorHandler, handleAutoSaveError } from '../utils/errorHandling';
import { helloWorldNotebook } from '../data/helloWorldNotebook';

interface NotebookStore {
  notebookId: string | null;
  notebookName: string;
  notebookDescription: string;
  cells: Cell[];
  activeCell: string | null;
  executionQueue: string[];
  variables: Variable[];
  isPublic: boolean;
  isDirty: boolean;
  isSaving: boolean;
  lastSaved: number | null;
  isGuestMode: boolean;
  
  // Actions
  addCell: (type: CellType, position?: number) => void;
  updateCell: (id: string, updates: Partial<Cell>) => void;
  deleteCell: (id: string) => void;
  duplicateCell: (id: string) => void;
  moveCell: (fromIndex: number, toIndex: number) => void;
  executeCell: (id: string) => Promise<void>;
  executeCells: (ids: string[]) => Promise<void>;
  setActiveCell: (id: string | null) => void;
  clearOutputs: (id: string) => void;
  updateVariable: (name: string, value: unknown, cellId: string) => void;
  getVariable: (name: string) => unknown;
  convertCellType: (id: string, newType: CellType) => void;
  
  // Folding actions
  toggleCellFold: (id: string) => void;
  foldCell: (id: string) => void;
  unfoldCell: (id: string) => void;
  foldAllCells: () => void;
  unfoldAllCells: () => void;
  foldCellsByType: (type: CellType) => void;
  foldCompletedCells: () => void;
  
  // Persistence actions
  saveNotebook: (isAutoSave?: boolean) => Promise<void>;
  loadNotebook: (id: string) => Promise<void>;
  createNewNotebook: (name?: string) => void;
  updateNotebookMeta: (updates: { name?: string; description?: string; isPublic?: boolean }) => void;
  setFromSharedNotebook: (notebook: any) => void;
  loadHelloWorld: () => void;
  setGuestMode: (isGuest: boolean) => void;
}

export const useNotebookStore = create<NotebookStore>()(
  devtools(
    persist(
      (set, get) => ({
        notebookId: null,
        notebookName: helloWorldNotebook.name,
        notebookDescription: helloWorldNotebook.description,
        isPublic: false,
        isDirty: false,
        isSaving: false,
        lastSaved: null,
        isGuestMode: true,
        cells: helloWorldNotebook.cells,
        activeCell: null,
        executionQueue: [],
        variables: [],
        
        addCell: (type, position) => {
          const newCell: Cell = {
            id: uuidv4(),
            type,
            content: '',
            outputs: [],
            executionState: 'idle',
            executionCount: null,
            metadata: {},
            position: position ?? get().cells.length,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          };
          
          set((state) => {
            const cells = [...state.cells];
            if (position !== undefined) {
              cells.splice(position, 0, newCell);
              // Update positions for cells after insertion
              cells.forEach((cell, idx) => {
                cell.position = idx;
              });
            } else {
              cells.push(newCell);
            }
            return { cells, activeCell: newCell.id, isDirty: true };
          });
        },
        
        updateCell: (id, updates) => {
          set((state) => ({
            cells: state.cells.map((cell) =>
              cell.id === id
                ? { ...cell, ...updates, updatedAt: Date.now() }
                : cell
            ),
            isDirty: true
          }));
        },
        
        deleteCell: (id) => {
          set((state) => {
            const cells = state.cells.filter((cell) => cell.id !== id);
            // Update positions
            cells.forEach((cell, idx) => {
              cell.position = idx;
            });
            return {
              cells,
              activeCell: state.activeCell === id ? null : state.activeCell,
              isDirty: true
            };
          });
        },
        
        duplicateCell: (id) => {
          set((state) => {
            const originalCell = state.cells.find((cell) => cell.id === id);
            if (!originalCell) return state;
            
            const currentTime = Date.now();
            const duplicatedCell: Cell = {
              ...originalCell,
              id: uuidv4(),
              outputs: [], // Clear outputs for the duplicate
              executionState: 'idle', // Reset execution state
              executionCount: null, // Clear execution count
              createdAt: currentTime,
              updatedAt: currentTime,
              folded: false, // Ensure duplicate is unfolded
              position: originalCell.position + 1 // Position after original
            };
            
            const cells = [...state.cells];
            const insertIndex = cells.findIndex(cell => cell.id === id) + 1;
            
            // Insert the duplicated cell
            cells.splice(insertIndex, 0, duplicatedCell);
            
            // Update positions for cells after insertion
            cells.forEach((cell, idx) => {
              cell.position = idx;
            });
            
            return { 
              cells, 
              activeCell: duplicatedCell.id, // Activate the duplicated cell
              isDirty: true 
            };
          });

          // Show success notification
          import('react-hot-toast').then((toast) => {
            toast.default.success('Cell duplicated successfully!');
          });
        },
        
        moveCell: (fromIndex, toIndex) => {
          set((state) => {
            const cells = [...state.cells];
            const [movedCell] = cells.splice(fromIndex, 1);
            cells.splice(toIndex, 0, movedCell);
            // Update positions
            cells.forEach((cell, idx) => {
              cell.position = idx;
            });
            return { cells, isDirty: true };
          });
        },
        
        executeCell: async (id) => {
          const cell = get().cells.find((c) => c.id === id);
          if (!cell) return;
          
          // Only execute prompt and code cells
          if (cell.type === 'markdown') return;
          
          // Set cell to running state
          get().updateCell(id, { 
            executionState: 'running',
            outputs: []
          });
          
          // Track executions for guest mode prompts
          const state = get();
          if (state.isGuestMode) {
            const executedCells = state.cells.filter(c => c.executionCount && c.executionCount > 0).length;
            
            // Show prompt after 3 successful executions
            if (executedCells === 2) { // Will be 3 after this execution
              setTimeout(async () => {
                const toast = await import('react-hot-toast');
                toast.default('🎉 You\'re doing great! Sign up to save your notebooks.', {
                  duration: 8000,
                  position: 'bottom-center',
                  style: {
                    background: '#1e40af',
                    color: '#fff',
                    padding: '16px 24px',
                    fontSize: '14px',
                  },
                  icon: '✨',
                });
              }, 2000); // Show after 2 seconds
            }
          }
          
          try {
            const variables = get().variables;
            const variablesMap: Record<string, unknown> = {};
            
            // Convert variables array to map
            variables.forEach(variable => {
              variablesMap[variable.name] = variable.value;
            });
            
            // Handle Python code execution
            if (cell.type === 'code') {
              const { pyodideService } = await import('../services/pyodide');
              
              // Initialize Pyodide if needed
              if (pyodideService.getLoadingStatus() === 'idle') {
                get().updateCell(id, {
                  outputs: [{
                    type: 'stream',
                    content: 'Initializing Python environment...',
                    timestamp: Date.now(),
                  }]
                });
                await pyodideService.initialize();
              }
              
              // Execute Python code
              const result = await pyodideService.executeCode(cell.content, variablesMap);
              
              const executionCount = (cell.executionCount || 0) + 1;
              const outputs = [];
              
              // Add stdout if present
              if (result.stdout) {
                outputs.push({
                  type: 'result' as const,
                  content: result.stdout,
                  timestamp: Date.now(),
                });
              }
              
              // Add stderr if present
              if (result.stderr) {
                outputs.push({
                  type: 'error' as const,
                  content: result.stderr,
                  timestamp: Date.now(),
                });
              }
              
              // Update variables from Python execution
              if (result.variables) {
                Object.entries(result.variables).forEach(([key, value]) => {
                  get().updateVariable(key, value, id);
                });
              }
              
              get().updateCell(id, {
                executionState: result.success ? 'completed' : 'error',
                executionCount,
                outputs: outputs.length > 0 ? outputs : [{
                  type: 'result' as const,
                  content: '',
                  timestamp: Date.now(),
                }]
              });
              
              return;
            }
            
            // Handle prompt execution (existing code)
            const { ApiService } = await import('../services/api');
            
            // Use streaming execution for better UX
            const generator = ApiService.streamExecuteCell({
              cellId: id,
              content: cell.content,
              variables: variablesMap,
              cellPosition: cell.position,
              model: 'qwen/qwen3-32b',
              temperature: 0.7,
              maxTokens: 2048,
              notebookId: get().notebookId || undefined
            });

            let fullOutput = '';
            let executionCount = (cell.executionCount || 0) + 1;
            let lastUpdateTime = 0;
            const UPDATE_THROTTLE_MS = 100; // Update UI every 100ms max

            for await (const chunk of generator) {
              switch (chunk.type) {
                case 'token':
                  if (chunk.content) {
                    fullOutput += chunk.content;
                    
                    // Throttle UI updates to prevent infinite re-renders
                    const now = Date.now();
                    if (now - lastUpdateTime >= UPDATE_THROTTLE_MS) {
                      lastUpdateTime = now;
                      get().updateCell(id, {
                        outputs: [{
                          type: 'stream',
                          content: fullOutput,
                          timestamp: now,
                        }],
                        executionState: 'running'
                      });
                    }
                  }
                  break;
                  
                case 'done':
                  if (chunk.variables) {
                    // Only update the new variable created by this cell
                    const currentVariables = get().variables;
                    const currentVariableNames = new Set(currentVariables.map(v => v.name));
                    
                    Object.entries(chunk.variables).forEach(([key, value]) => {
                      // Only update if this is a new variable or was created by this cell
                      if (!currentVariableNames.has(key) || key.includes(id.slice(0, 4))) {
                        get().updateVariable(key, value, id);
                      }
                    });
                  }
                  
                  get().updateCell(id, {
                    executionState: 'completed',
                    executionCount: chunk.executionCount || executionCount,
                    outputs: [{
                      type: 'result',
                      content: fullOutput,
                      timestamp: Date.now(),
                    }]
                  });
                  break;
                    
                case 'error':
                  get().updateCell(id, {
                    executionState: 'error',
                    outputs: [{
                      type: 'error',
                      content: chunk.error || 'Unknown error occurred',
                      timestamp: Date.now(),
                    }]
                  });
                  break;
              }
            }
            
          } catch (error) {
            console.error('Cell execution error:', error);
            get().updateCell(id, {
              executionState: 'error',
              outputs: [{
                type: 'error',
                content: error instanceof Error ? error.message : 'Failed to connect to backend service',
                timestamp: Date.now(),
              }],
            });
          }
        },
        
        executeCells: async (ids) => {
          for (const id of ids) {
            await get().executeCell(id);
          }
        },
        
        setActiveCell: (id) => {
          // Auto-unfold when cell becomes active
          if (id) {
            const cell = get().cells.find((c) => c.id === id);
            if (cell?.folded) {
              get().updateCell(id, { folded: false });
            }
          }
          set({ activeCell: id });
        },
        
        clearOutputs: (id) => {
          get().updateCell(id, { outputs: [], executionCount: null });
        },
        
        updateVariable: (name, value, cellId) => {
          set((state) => {
            const existingIndex = state.variables.findIndex((v) => v.name === name);
            const newVariable = { name, value, cellId };
            
            if (existingIndex >= 0) {
              const variables = [...state.variables];
              variables[existingIndex] = newVariable;
              return { variables };
            } else {
              return { variables: [...state.variables, newVariable] };
            }
          });
        },
        
        getVariable: (name) => {
          const variable = get().variables.find((v) => v.name === name);
          return variable?.value;
        },

        convertCellType: (id, newType) => {
          const cell = get().cells.find((c) => c.id === id);
          if (!cell || cell.type === newType) return;

          const updates: Partial<Cell> = {
            type: newType,
            updatedAt: Date.now(),
          };

          // Clear outputs and execution state when converting away from code/prompt cells
          if (cell.type === 'code' || cell.type === 'prompt') {
            updates.outputs = [];
            updates.executionState = 'idle';
            updates.executionCount = null;
          }

          // Handle content transformation if needed
          if (cell.type === 'markdown' && newType !== 'markdown') {
            // When converting from markdown, ensure content is suitable for prompt/code
            // Keep content as-is but user might need to adjust
          } else if (newType === 'markdown' && cell.type !== 'markdown') {
            // When converting to markdown, content should work as-is
            // Markdown can display any text content
          }

          get().updateCell(id, updates);
        },

        // Folding methods
        toggleCellFold: (id) => {
          const cell = get().cells.find((c) => c.id === id);
          if (cell) {
            get().updateCell(id, { folded: !cell.folded });
          }
        },

        foldCell: (id) => {
          get().updateCell(id, { folded: true });
        },

        unfoldCell: (id) => {
          get().updateCell(id, { folded: false });
        },

        foldAllCells: () => {
          set((state) => ({
            cells: state.cells.map((cell) => ({ ...cell, folded: true })),
            isDirty: true
          }));
        },

        unfoldAllCells: () => {
          set((state) => ({
            cells: state.cells.map((cell) => ({ ...cell, folded: false })),
            isDirty: true
          }));
        },

        foldCellsByType: (type) => {
          set((state) => ({
            cells: state.cells.map((cell) => 
              cell.type === type ? { ...cell, folded: true } : cell
            ),
            isDirty: true
          }));
        },

        foldCompletedCells: () => {
          set((state) => ({
            cells: state.cells.map((cell) => 
              cell.executionState === 'completed' ? { ...cell, folded: true } : cell
            ),
            isDirty: true
          }));
        },

        // Persistence methods
        saveNotebook: async (isAutoSave = false) => {
          const state = get();
          if (state.isSaving) return;

          // If in guest mode, don't save (handled by UI)
          if (state.isGuestMode) {
            return;
          }

          set({ isSaving: true });

          try {
            const { ApiService } = await import('../services/api');
            
            const notebookData = {
              id: state.notebookId || undefined,
              name: state.notebookName,
              description: state.notebookDescription,
              cells: state.cells,
              variables: state.variables,
              isPublic: state.isPublic
            };

            const savedNotebook = await ApiService.saveNotebook(notebookData);
            
            set({
              notebookId: savedNotebook.id,
              isDirty: false,
              lastSaved: Date.now(),
              isSaving: false
            });

            // Show success notification (only for manual saves)
            if (!isAutoSave) {
              const toast = await import('react-hot-toast');
              toast.default.success('Notebook saved successfully!');
            }

          } catch (error) {
            set({ isSaving: false });
            
            if (isAutoSave) {
              // Use network-aware auto-save error handling
              handleAutoSaveError(error);
            } else {
              // Use regular error handling for manual saves
              ErrorHandler.handleApiError(error, 'save notebook');
            }
          }
        },

        loadNotebook: async (id: string) => {
          try {
            const { ApiService } = await import('../services/api');
            const notebook = await ApiService.getNotebook(id);
            
            set({
              notebookId: notebook.id,
              notebookName: notebook.name,
              notebookDescription: notebook.description || '',
              cells: notebook.cells,
              variables: notebook.variables,
              isPublic: notebook.isPublic,
              isDirty: false,
              lastSaved: notebook.updatedAt,
              activeCell: null,
              isGuestMode: false
            });

            const toast = await import('react-hot-toast');
            toast.default.success('Notebook loaded successfully!');

          } catch (error) {
            ErrorHandler.handleApiError(error, 'load notebook');
          }
        },

        createNewNotebook: (name?: string) => {
          const { authService } = require('../services/auth');
          const isAuthenticated = authService.isAuthenticated();
          
          set({
            notebookId: null,
            notebookName: name || 'Untitled Notebook',
            notebookDescription: '',
            cells: [],
            variables: [],
            isPublic: false,
            isDirty: false,
            lastSaved: null,
            activeCell: null,
            isGuestMode: !isAuthenticated
          });
        },

        updateNotebookMeta: (updates) => {
          set((state) => ({
            ...state,
            ...updates,
            isDirty: true
          }));
        },

        setFromSharedNotebook: (notebook) => {
          set({
            notebookId: notebook.id,
            notebookName: `${notebook.name} (Shared)`,
            notebookDescription: notebook.description || '',
            cells: notebook.cells || [],
            variables: notebook.variables || [],
            isPublic: notebook.isPublic,
            isDirty: false,
            lastSaved: notebook.updatedAt,
            activeCell: null,
            isGuestMode: false
          });
        },

        loadHelloWorld: () => {
          set({
            notebookId: null,
            notebookName: helloWorldNotebook.name,
            notebookDescription: helloWorldNotebook.description,
            cells: helloWorldNotebook.cells,
            variables: helloWorldNotebook.variables,
            isPublic: false,
            isDirty: false,
            lastSaved: null,
            activeCell: null,
            isGuestMode: true
          });
        },

        setGuestMode: (isGuest: boolean) => {
          set({ isGuestMode: isGuest });
        },
      }),
      { 
        name: 'notebook-storage',
        partialize: (state) => ({
          cells: state.cells,
          notebookName: state.notebookName,
          variables: state.variables,
          notebookId: state.notebookId,
          notebookDescription: state.notebookDescription,
          lastSaved: state.lastSaved,
        }),
      }
    )
  )
);