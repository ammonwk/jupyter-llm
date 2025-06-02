export interface PromptVersion {
  id: string;
  cellId: string;
  versionNumber: number;
  content: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
  isActive: boolean;
  createdAt: number;
  metadata: {
    name?: string;
    description?: string;
    tags?: string[];
  };
}

export interface ABTest {
  id: string;
  notebookId: string;
  cellId: string;
  name: string;
  description?: string;
  versions: string[]; // Array of version IDs
  metrics: {
    [versionId: string]: {
      executionCount: number;
      avgResponseTime: number;
      avgTokens: number;
      avgCost: number;
      successRate: number;
    };
  };
  status: 'draft' | 'running' | 'completed' | 'paused';
  createdAt: number;
  updatedAt: number;
}

export interface ABTestResult {
  versionId: string;
  version: PromptVersion;
  output: string;
  executionTime: number;
  tokensUsed?: {
    prompt: number;
    completion: number;
    total: number;
  };
  cost?: number;
  timestamp: number;
}