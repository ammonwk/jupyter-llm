import { Request, Response } from 'express';
import { OpenRouterService } from '../services/OpenRouterService';
import { CostTrackingService } from '../services/CostTrackingService';
import { ExecuteCellRequest, StreamChunk } from '../types';
import { v4 as uuidv4 } from 'uuid';

export class ExecutionController {
  private openRouterService: OpenRouterService;
  private costTrackingService: CostTrackingService;

  constructor() {
    this.openRouterService = new OpenRouterService();
    this.costTrackingService = new CostTrackingService();
  }

  private generateVarName(content: string, cellId: string, position?: number): string {
    // Extract first meaningful words from content
    const words = content
      .replace(/[^\w\s]/g, ' ')  // Remove special chars
      .trim()
      .split(/\s+/)
      .filter(w => w.length > 2)  // Skip short words
      .slice(0, 3)  // Take first 3 meaningful words
      .map(w => w.toLowerCase());
    
    if (words.length > 0) {
      const base = words.join('_');
      // Add position suffix if provided to ensure uniqueness
      return position !== undefined ? `${base}_${position + 1}` : `${base}_${cellId.slice(0, 4)}`;
    }
    
    // Fallback to position-based naming
    return position !== undefined ? `output_${position + 1}` : `output_${cellId.slice(0, 8)}`;
  }

  private async recordExecution(
    req: Request,
    cellId: string,
    notebookId: string | undefined,
    model: string,
    content: string,
    output: string,
    tokensUsed: any,
    executionTimeMs: number,
    status: 'success' | 'error'
  ) {
    try {
      await this.costTrackingService.recordExecution({
        userId: req.user?.userId,
        notebookId: notebookId || 'unknown',
        cellId,
        model,
        promptTokens: tokensUsed?.prompt || 0,
        completionTokens: tokensUsed?.completion || 0,
        totalTokens: tokensUsed?.total || 0,
        executionTimeMs,
        status,
        timestamp: Date.now(),
        metadata: {
          cellType: 'prompt',
          outputLength: output.length
        }
      });
    } catch (error) {
      console.error('Failed to record execution metrics:', error);
    }
  }

  async executeCell(req: Request, res: Response) {
    try {
      const { cellId, content, variables, cellPosition, model, temperature, maxTokens, notebookId }: ExecuteCellRequest = req.body;

      if (!content) {
        return res.status(400).json({ error: 'Content is required' });
      }

      const startTime = Date.now();
      let executionCount = 1; // In a real app, this would be stored per cell
      let fullOutput = '';
      let tokensUsed: any = null;

      // Process content with variable substitution
      const processedContent = this.openRouterService.substituteVariables(content, variables || {});

      // Prepare messages for OpenRouter
      const messages = [
        {
          role: 'user' as const,
          content: processedContent
        }
      ];

      try {
        // Stream the response
        const generator = this.openRouterService.streamCompletion(
          messages,
          model || 'qwen/qwen3-32b',
          temperature || 0.7,
          maxTokens || 2048
        );

        for await (const chunk of generator) {
          if (chunk.content) {
            fullOutput += chunk.content;
          }
          if (chunk.usage) {
            tokensUsed = chunk.usage;
          }
        }

        const executionTimeMs = Date.now() - startTime;

        // Extract output variables with meaningful names
        const outputVariables = { ...variables };
        const outputKey = this.generateVarName(content, cellId, cellPosition);
        outputVariables[outputKey] = fullOutput;

        const response = {
          cellId,
          output: fullOutput,
          executionCount,
          variables: outputVariables,
          tokensUsed,
          executionTimeMs
        };

        // Record execution metrics
        await this.recordExecution(
          req, cellId, notebookId, model || 'qwen/qwen3-32b',
          content, fullOutput, tokensUsed, executionTimeMs, 'success'
        );

        res.json(response);

      } catch (llmError) {
        console.error('LLM execution error:', llmError);
        
        const executionTimeMs = Date.now() - startTime;
        
        // Record failed execution for analytics
        await this.recordExecution(
          req, cellId, notebookId, model || 'qwen/qwen3-32b',
          content, '', null, executionTimeMs, 'error'
        );

        // Determine error type and message
        const errorMessage = llmError instanceof Error ? llmError.message : 'Unknown LLM error';
        let statusCode = 500;
        let errorType = 'llm_error';

        // Check for specific error types
        if (errorMessage.includes('401') || errorMessage.includes('unauthorized')) {
          statusCode = 401;
          errorType = 'auth_error';
        } else if (errorMessage.includes('429') || errorMessage.includes('rate limit')) {
          statusCode = 429;
          errorType = 'rate_limit';
        } else if (errorMessage.includes('timeout')) {
          statusCode = 408;
          errorType = 'timeout';
        }

        // Return proper error response
        res.status(statusCode).json({
          cellId,
          error: errorType,
          message: errorMessage,
          executionTimeMs,
          timestamp: new Date().toISOString()
        });
      }

    } catch (error) {
      console.error('Cell execution error:', error);
      res.status(500).json({ 
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  async streamExecuteCell(req: Request, res: Response) {
    try {
      const { cellId, content, variables, cellPosition, model, temperature, maxTokens }: ExecuteCellRequest = req.body;

      if (!content) {
        return res.status(400).json({ error: 'Content is required' });
      }

      // Set up SSE headers
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
      });

      const startTime = Date.now();
      let executionCount = 1;
      let fullOutput = '';
      let tokensUsed: any = null;

      // Process content with variable substitution
      const processedContent = this.openRouterService.substituteVariables(content, variables || {});

      // Prepare messages for OpenRouter
      const messages = [
        {
          role: 'user' as const,
          content: processedContent
        }
      ];

      try {
        // Stream the response
        const generator = this.openRouterService.streamCompletion(
          messages,
          model || 'qwen/qwen3-32b',
          temperature || 0.7,
          maxTokens || 2048
        );

        for await (const chunk of generator) {
          if (chunk.content) {
            fullOutput += chunk.content;
            
            const streamChunk: StreamChunk = {
              type: 'token',
              cellId,
              content: chunk.content
            };

            res.write(`data: ${JSON.stringify(streamChunk)}\n\n`);
          }
          
          if (chunk.usage) {
            tokensUsed = chunk.usage;
          }
        }

        // Send completion
        const outputVariables = { ...variables };
        const outputKey = this.generateVarName(content, cellId, cellPosition);
        outputVariables[outputKey] = fullOutput;

        const doneChunk: StreamChunk = {
          type: 'done',
          cellId,
          executionCount,
          variables: outputVariables,
          tokensUsed,
          executionTimeMs: Date.now() - startTime
        };

        res.write(`data: ${JSON.stringify(doneChunk)}\n\n`);

      } catch (llmError) {
        console.error('LLM streaming error:', llmError);
        
        const errorChunk: StreamChunk = {
          type: 'error',
          cellId,
          error: llmError instanceof Error ? llmError.message : 'LLM service error'
        };

        res.write(`data: ${JSON.stringify(errorChunk)}\n\n`);
      }

      res.end();

    } catch (error) {
      console.error('Stream execution error:', error);
      
      const errorChunk: StreamChunk = {
        type: 'error',
        cellId: req.body.cellId || 'unknown',
        error: error instanceof Error ? error.message : 'Internal server error'
      };

      res.write(`data: ${JSON.stringify(errorChunk)}\n\n`);
      res.end();
    }
  }

  async checkHealth(req: Request, res: Response) {
    try {
      const isConnected = await this.openRouterService.testConnection();
      res.json({
        status: 'OK',
        openrouter: isConnected ? 'connected' : 'disconnected',
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      res.status(500).json({
        status: 'Error',
        openrouter: 'error',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString()
      });
    }
  }
}