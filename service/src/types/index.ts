export interface ExecuteCellRequest {
  cellId: string;
  content: string;
  variables: Record<string, unknown>;
  cellPosition?: number;
  model?: string;
  temperature?: number;
  maxTokens?: number;
  notebookId?: string;
}

export interface ExecuteCellResponse {
  cellId: string;
  output: string;
  executionCount: number;
  variables: Record<string, unknown>;
  tokensUsed?: {
    prompt: number;
    completion: number;
    total: number;
  };
  executionTimeMs: number;
}

export interface StreamChunk {
  type: 'token' | 'done' | 'error';
  cellId: string;
  content?: string;
  error?: string;
  executionCount?: number;
  variables?: Record<string, unknown>;
  tokensUsed?: {
    prompt: number;
    completion: number;
    total: number;
  };
  executionTimeMs?: number;
}

export interface OpenRouterMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface OpenRouterRequest {
  model: string;
  messages: OpenRouterMessage[];
  temperature?: number;
  max_tokens?: number;
  stream: boolean;
  provider?: {
    order: string[];
  };
}

export interface OpenRouterStreamChunk {
  choices: Array<{
    delta: {
      content?: string;
    };
    finish_reason?: string;
  }>;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

// Notebook types
export interface Cell {
  id: string;
  type: 'prompt' | 'markdown' | 'code';
  content: string;
  outputs: CellOutput[];
  executionState: 'idle' | 'queued' | 'running' | 'completed' | 'error';
  executionCount: number | null;
  metadata: Record<string, unknown>;
  position: number;
  createdAt: number;
  updatedAt: number;
}

export interface CellOutput {
  type: 'stream' | 'error' | 'result';
  content: string;
  timestamp?: number;
}

export interface Variable {
  name: string;
  value: unknown;
  cellId: string;
}

export interface NotebookData {
  id: string;
  name: string;
  description?: string;
  cells: Cell[];
  variables: Variable[];
  isPublic: boolean;
  userId?: string; // Owner of the notebook
  createdAt: number;
  updatedAt: number;
  metadata: {
    totalExecutions?: number;
    lastExecutionTime?: number;
    tags?: string[];
  };
}

export interface SaveNotebookRequest {
  name: string;
  description?: string;
  cells: Cell[];
  variables: Variable[];
  isPublic?: boolean;
}

export interface NotebookSummary {
  id: string;
  name: string;
  description?: string;
  isPublic: boolean;
  userId?: string;
  createdAt: number;
  updatedAt: number;
  cellCount: number;
  lastExecutionTime?: number;
}