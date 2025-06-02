export type CellType = 'prompt' | 'markdown' | 'code';
export type ExecutionState = 'idle' | 'queued' | 'running' | 'completed' | 'error';

export interface CellOutput {
  type: 'stream' | 'error' | 'result';
  content: string;
  timestamp?: number;
}

export interface Cell {
  id: string;
  type: CellType;
  content: string;
  outputs: CellOutput[];
  executionState: ExecutionState;
  executionCount: number | null;
  executionTime?: number; // in milliseconds
  metadata: Record<string, unknown>;
  position: number;
  createdAt: number;
  updatedAt: number;
  folded?: boolean; // Whether the cell is folded/collapsed
}

export interface Notebook {
  id: string;
  name: string;
  cells: Cell[];
  createdAt: number;
  updatedAt: number;
}

export interface Variable {
  name: string;
  value: unknown;
  cellId: string;
}