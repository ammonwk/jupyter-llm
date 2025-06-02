import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { v4 as uuidv4 } from 'uuid';
import type { Cell, CellType, Variable } from '../types/notebook';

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
  
  // Actions
  addCell: (type: CellType, position?: number) => void;
  updateCell: (id: string, updates: Partial<Cell>) => void;
  deleteCell: (id: string) => void;
  moveCell: (fromIndex: number, toIndex: number) => void;
  executeCell: (id: string) => Promise<void>;
  executeCells: (ids: string[]) => Promise<void>;
  setActiveCell: (id: string | null) => void;
  clearOutputs: (id: string) => void;
  updateVariable: (name: string, value: unknown, cellId: string) => void;
  getVariable: (name: string) => unknown;
  
  // Persistence actions
  saveNotebook: () => Promise<void>;
  loadNotebook: (id: string) => Promise<void>;
  createNewNotebook: (name?: string) => void;
  updateNotebookMeta: (updates: { name?: string; description?: string; isPublic?: boolean }) => void;
  setFromSharedNotebook: (notebook: any) => void;
}

export const useNotebookStore = create<NotebookStore>()(
  devtools(
    persist(
      (set, get) => ({
        notebookId: null,
        notebookName: 'Example: Product Review Analysis',
        notebookDescription: 'A demonstration of multi-step AI workflows for analyzing product reviews',
        isPublic: false,
        isDirty: false,
        isSaving: false,
        lastSaved: null,
        cells: [
          {
            id: 'demo-1',
            type: 'markdown',
            content: '# Product Review Analysis Pipeline\n\nThis notebook demonstrates how to chain AI prompts for analyzing product reviews. Each cell feeds into the next one using variables.',
            outputs: [],
            executionState: 'idle',
            executionCount: null,
            metadata: {},
            position: 0,
            createdAt: Date.now() - 1000000,
            updatedAt: Date.now() - 1000000,
          },
          {
            id: 'demo-2',
            type: 'prompt',
            content: 'Extract the key themes from this product review:\n\n"This phone is amazing! The camera quality is outstanding and battery life is incredible. However, the price is quite high and the storage space fills up quickly. Overall, I\'m satisfied with the purchase."',
            outputs: [],
            executionState: 'idle',
            executionCount: null,
            metadata: {},
            position: 1,
            createdAt: Date.now() - 900000,
            updatedAt: Date.now() - 900000,
          },
          {
            id: 'demo-3',
            type: 'prompt',
            content: 'Based on these themes: {{output_2}}\n\nRate each aspect (camera, battery, price, storage) on a scale of 1-5 and provide a brief explanation for each rating.',
            outputs: [],
            executionState: 'idle',
            executionCount: null,
            metadata: {},
            position: 2,
            createdAt: Date.now() - 800000,
            updatedAt: Date.now() - 800000,
          },
          {
            id: 'demo-4',
            type: 'prompt',
            content: 'Generate a concise summary report combining:\n- Original themes: {{output_2}}\n- Ratings: {{output_3}}\n\nFormat as a bullet-point executive summary for product managers.',
            outputs: [],
            executionState: 'idle',
            executionCount: null,
            metadata: {},
            position: 3,
            createdAt: Date.now() - 700000,
            updatedAt: Date.now() - 700000,
          }
        ] as Cell[],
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

        // Persistence methods
        saveNotebook: async () => {
          const state = get();
          if (state.isSaving) return;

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

            // Show success notification
            const toast = await import('react-hot-toast');
            toast.default.success('Notebook saved successfully!');

          } catch (error) {
            console.error('Failed to save notebook:', error);
            set({ isSaving: false });
            
            const toast = await import('react-hot-toast');
            toast.default.error('Failed to save notebook');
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
              activeCell: null
            });

            const toast = await import('react-hot-toast');
            toast.default.success('Notebook loaded successfully!');

          } catch (error) {
            console.error('Failed to load notebook:', error);
            const toast = await import('react-hot-toast');
            toast.default.error('Failed to load notebook');
          }
        },

        createNewNotebook: (name?: string) => {
          set({
            notebookId: null,
            notebookName: name || 'Untitled Notebook',
            notebookDescription: '',
            cells: [],
            variables: [],
            isPublic: false,
            isDirty: false,
            lastSaved: null,
            activeCell: null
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
            activeCell: null
          });
        },
      }),
      { 
        name: 'notebook-storage',
        partialize: (state) => ({
          cells: state.cells,
          notebookName: state.notebookName,
          variables: state.variables,
        }),
      }
    )
  )
);