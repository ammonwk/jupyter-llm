import { authService } from './auth';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8007/api';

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

// Notebook types (matching backend)
export interface NotebookData {
  id: string;
  name: string;
  description?: string;
  cells: Array<{
    id: string;
    type: 'prompt' | 'markdown' | 'code';
    content: string;
    outputs: Array<{
      type: 'stream' | 'error' | 'result';
      content: string;
      timestamp?: number;
    }>;
    executionState: 'idle' | 'queued' | 'running' | 'completed' | 'error';
    executionCount: number | null;
    metadata: Record<string, unknown>;
    position: number;
    createdAt: number;
    updatedAt: number;
  }>;
  variables: Array<{
    name: string;
    value: unknown;
    cellId: string;
  }>;
  isPublic: boolean;
  userId?: string;
  createdAt: number;
  updatedAt: number;
  metadata: {
    totalExecutions?: number;
    lastExecutionTime?: number;
    tags?: string[];
  };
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

// Template types
export interface TemplateSummary {
  id: string;
  name: string;
  description: string;
  category: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  tags: string[];
  estimatedTime: string;
  usageCount: number;
  isOfficial: boolean;
  cellCount: number;
}

export interface Template {
  id: string;
  name: string;
  description: string;
  category: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  tags: string[];
  cells: any[];
  variables: any[];
  estimatedTime: string;
  usageCount: number;
  isOfficial: boolean;
  createdAt: number;
  updatedAt: number;
}

export class ApiService {
  static async executeCell(request: ExecuteCellRequest): Promise<ExecuteCellResponse> {
    try {
      const response = await fetch(`${API_BASE_URL}/cells/execute`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authService.getAuthHeaders(),
        },
        body: JSON.stringify(request),
      });

      if (!response.ok) {
        throw new Error(`API Error: ${response.status} - ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to execute cell:', error);
      throw error;
    }
  }

  static async* streamExecuteCell(request: ExecuteCellRequest): AsyncGenerator<StreamChunk, void, unknown> {
    try {
      const response = await fetch(`${API_BASE_URL}/cells/execute/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authService.getAuthHeaders(),
        },
        body: JSON.stringify(request),
      });

      if (!response.ok) {
        throw new Error(`API Error: ${response.status} - ${response.statusText}`);
      }

      if (!response.body) {
        throw new Error('No response body for streaming');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      try {
        while (true) {
          const { done, value } = await reader.read();
          
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || ''; // Keep the last incomplete line

          for (const line of lines) {
            if (line.trim() === '') continue;
            if (line.startsWith('data: ')) {
              const data = line.slice(6);
              try {
                const chunk: StreamChunk = JSON.parse(data);
                yield chunk;
              } catch (error) {
                console.warn('Failed to parse streaming chunk:', data);
              }
            }
          }
        }
      } finally {
        reader.releaseLock();
      }
    } catch (error) {
      console.error('Failed to stream execute cell:', error);
      yield {
        type: 'error',
        cellId: request.cellId,
        error: error instanceof Error ? error.message : 'Unknown streaming error'
      };
    }
  }


  // Notebook Management APIs
  static async saveNotebook(notebook: {
    id?: string;
    name: string;
    description?: string;
    cells: any[];
    variables: any[];
    isPublic?: boolean;
  }): Promise<NotebookData> {
    try {
      const url = notebook.id 
        ? `${API_BASE_URL}/notebooks/${notebook.id}`
        : `${API_BASE_URL}/notebooks`;
      
      const method = notebook.id ? 'PUT' : 'POST';
      
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...authService.getAuthHeaders(),
        },
        body: JSON.stringify(notebook),
      });

      if (!response.ok) {
        throw new Error(`Failed to save notebook: ${response.status} - ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to save notebook:', error);
      throw error;
    }
  }

  static async getNotebook(id: string): Promise<NotebookData> {
    try {
      const response = await fetch(`${API_BASE_URL}/notebooks/${id}`, {
        headers: authService.getAuthHeaders(),
      });

      if (!response.ok) {
        throw new Error(`Failed to get notebook: ${response.status} - ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to get notebook:', error);
      throw error;
    }
  }

  static async listNotebooks(options?: {
    limit?: number;
    offset?: number;
    search?: string;
  }): Promise<NotebookSummary[]> {
    try {
      const params = new URLSearchParams();
      if (options?.limit) params.append('limit', options.limit.toString());
      if (options?.offset) params.append('offset', options.offset.toString());
      if (options?.search) params.append('search', options.search);

      const response = await fetch(`${API_BASE_URL}/notebooks?${params}`, {
        headers: authService.getAuthHeaders(),
      });

      if (!response.ok) {
        throw new Error(`Failed to list notebooks: ${response.status} - ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to list notebooks:', error);
      throw error;
    }
  }

  static async deleteNotebook(id: string): Promise<void> {
    try {
      const response = await fetch(`${API_BASE_URL}/notebooks/${id}`, {
        method: 'DELETE',
        headers: authService.getAuthHeaders(),
      });

      if (!response.ok) {
        throw new Error(`Failed to delete notebook: ${response.status} - ${response.statusText}`);
      }
    } catch (error) {
      console.error('Failed to delete notebook:', error);
      throw error;
    }
  }

  static async duplicateNotebook(id: string, name?: string): Promise<NotebookData> {
    try {
      const response = await fetch(`${API_BASE_URL}/notebooks/${id}/duplicate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authService.getAuthHeaders(),
        },
        body: JSON.stringify({ name }),
      });

      if (!response.ok) {
        throw new Error(`Failed to duplicate notebook: ${response.status} - ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to duplicate notebook:', error);
      throw error;
    }
  }

  static async getPublicNotebooks(limit?: number): Promise<NotebookSummary[]> {
    try {
      const params = new URLSearchParams();
      if (limit) params.append('limit', limit.toString());

      const response = await fetch(`${API_BASE_URL}/notebooks/public?${params}`);

      if (!response.ok) {
        throw new Error(`Failed to get public notebooks: ${response.status} - ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to get public notebooks:', error);
      throw error;
    }
  }

  static async getSharedNotebook(id: string): Promise<NotebookData> {
    try {
      const response = await fetch(`${API_BASE_URL}/notebooks/shared/${id}`);

      if (!response.ok) {
        if (response.status === 403) {
          throw new Error('This notebook is not publicly shared');
        }
        if (response.status === 404) {
          throw new Error('Notebook not found');
        }
        throw new Error(`Failed to get shared notebook: ${response.status} - ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to get shared notebook:', error);
      throw error;
    }
  }

  // Template APIs
  static async getTemplates(options?: {
    category?: string;
    difficulty?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<TemplateSummary[]> {
    try {
      const params = new URLSearchParams();
      if (options?.category) params.append('category', options.category);
      if (options?.difficulty) params.append('difficulty', options.difficulty);
      if (options?.search) params.append('search', options.search);
      if (options?.limit) params.append('limit', options.limit.toString());
      if (options?.offset) params.append('offset', options.offset.toString());

      const response = await fetch(`${API_BASE_URL}/templates?${params}`);

      if (!response.ok) {
        throw new Error(`Failed to get templates: ${response.status} - ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to get templates:', error);
      throw error;
    }
  }

  static async getTemplate(id: string): Promise<Template> {
    try {
      const response = await fetch(`${API_BASE_URL}/templates/${id}`);

      if (!response.ok) {
        throw new Error(`Failed to get template: ${response.status} - ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to get template:', error);
      throw error;
    }
  }

  static async useTemplate(id: string): Promise<{
    name: string;
    description: string;
    cells: any[];
    variables: any[];
  }> {
    try {
      const response = await fetch(`${API_BASE_URL}/templates/${id}/use`, {
        method: 'POST',
      });

      if (!response.ok) {
        throw new Error(`Failed to use template: ${response.status} - ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to use template:', error);
      throw error;
    }
  }

  static async getTemplateCategories(): Promise<string[]> {
    try {
      const response = await fetch(`${API_BASE_URL}/templates/categories`);

      if (!response.ok) {
        throw new Error(`Failed to get template categories: ${response.status} - ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to get template categories:', error);
      throw error;
    }
  }

  // Export notebook
  static async exportNotebook(
    id: string, 
    options: {
      format: 'json' | 'pdf' | 'csv' | 'ipynb';
      includeOutputs?: boolean;
      includeVariables?: boolean;
      title?: string;
    }
  ): Promise<void> {
    try {
      const params = new URLSearchParams({
        format: options.format,
        ...(options.includeOutputs !== undefined && { includeOutputs: options.includeOutputs.toString() }),
        ...(options.includeVariables !== undefined && { includeVariables: options.includeVariables.toString() }),
        ...(options.title && { title: options.title })
      });

      const response = await fetch(`${API_BASE_URL}/notebooks/${id}/export?${params}`, {
        headers: authService.getAuthHeaders(),
      });

      if (!response.ok) {
        throw new Error(`Failed to export notebook: ${response.status} - ${response.statusText}`);
      }

      // Get the filename from the Content-Disposition header
      const contentDisposition = response.headers.get('Content-Disposition');
      let filename = `notebook_export.${options.format}`;
      
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename="(.+)"/);
        if (filenameMatch) {
          filename = filenameMatch[1];
        }
      }

      // Create blob and download
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

    } catch (error) {
      console.error('Failed to export notebook:', error);
      throw error;
    }
  }

  // Health check methods
  static async checkHealth(): Promise<{
    backend: string;
    openrouter: string;
    database: string;
    version: string;
  }> {
    try {
      const response = await fetch(`${API_BASE_URL}/health`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`Health check failed: ${response.status} - ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to check health:', error);
      // Return basic status when health endpoint fails
      return {
        backend: 'disconnected',
        openrouter: 'unknown',
        database: 'unknown',
        version: 'unknown'
      };
    }
  }
}