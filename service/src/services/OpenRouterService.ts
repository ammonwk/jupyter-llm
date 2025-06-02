import axios, { AxiosResponse } from 'axios';
import { 
  OpenRouterRequest, 
  OpenRouterStreamChunk,
  OpenRouterMessage 
} from '../types';

export class OpenRouterService {
  private apiKey: string;
  private baseUrl = 'https://openrouter.ai/api/v1/chat/completions';
  
  constructor() {
    this.apiKey = process.env.OPENROUTER_API_KEY || '';
    if (!this.apiKey) {
      console.warn('OPENROUTER_API_KEY not set. LLM functionality will be limited.');
    }
  }

  private getHeaders() {
    return {
      'Authorization': `Bearer ${this.apiKey}`,
      'HTTP-Referer': process.env.HTTP_REFERER || 'http://localhost:3000',
      'X-Title': 'Jupyter LLM Notebook',
      'Content-Type': 'application/json',
    };
  }

  async* streamCompletion(
    messages: OpenRouterMessage[],
    model: string = 'qwen/qwen3-32b',
    temperature: number = 0.7,
    maxTokens: number = 2048
  ): AsyncGenerator<{ content: string; usage?: any }, void, unknown> {
    if (!this.apiKey) {
      throw new Error('OpenRouter API key not configured');
    }

    const payload: OpenRouterRequest = {
      model,
      messages,
      temperature,
      max_tokens: maxTokens,
      stream: true,
      provider: { order: ['cerebras'] }
    };

    try {
      const response: AxiosResponse = await axios.post(
        this.baseUrl,
        payload,
        {
          headers: this.getHeaders(),
          responseType: 'stream',
          timeout: 60000, // 60 second timeout
        }
      );

      let fullContent = '';
      let usage: any = null;

      for await (const chunk of this.parseStreamResponse(response.data)) {
        if (chunk.content) {
          fullContent += chunk.content;
          yield { content: chunk.content };
        }
        if (chunk.usage) {
          usage = chunk.usage;
        }
      }

      // Yield final usage info
      if (usage) {
        yield { content: '', usage };
      }

    } catch (error) {
      console.error('OpenRouter API error:', error);
      if (axios.isAxiosError(error)) {
        throw new Error(`API Error: ${error.response?.status} - ${error.response?.statusText}`);
      }
      throw new Error('Failed to connect to OpenRouter API');
    }
  }

  private async* parseStreamResponse(stream: any): AsyncGenerator<{ content?: string; usage?: any }, void, unknown> {
    let buffer = '';

    for await (const chunk of stream) {
      buffer += chunk.toString();
      const lines = buffer.split('\n');
      buffer = lines.pop() || ''; // Keep the last incomplete line in buffer

      for (const line of lines) {
        if (line.trim() === '') continue;
        if (line.startsWith('data: ')) {
          const data = line.slice(6);
          if (data.trim() === '[DONE]') {
            return;
          }
          
          try {
            const parsed: OpenRouterStreamChunk = JSON.parse(data);
            
            if (parsed.choices && parsed.choices.length > 0) {
              const choice = parsed.choices[0];
              const content = choice.delta?.content;
              
              if (content) {
                yield { content };
              }
            }

            if (parsed.usage) {
              yield { usage: parsed.usage };
            }
            
          } catch (error) {
            // Skip malformed JSON chunks
            continue;
          }
        }
      }
    }
  }

  async testConnection(): Promise<boolean> {
    if (!this.apiKey) return false;
    
    try {
      const messages: OpenRouterMessage[] = [
        { role: 'user', content: 'Hello! Just testing the connection.' }
      ];
      
      const generator = this.streamCompletion(messages, 'qwen/qwen3-32b', 0.7, 50);
      const firstChunk = await generator.next();
      
      return !firstChunk.done;
    } catch (error) {
      console.error('OpenRouter connection test failed:', error);
      return false;
    }
  }

  substituteVariables(content: string, variables: Record<string, unknown>): string {
    let processedContent = content;
    
    // Replace {{variable}} patterns with actual values
    Object.entries(variables).forEach(([key, value]) => {
      const pattern = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, 'g');
      const valueStr = typeof value === 'string' ? value : JSON.stringify(value);
      processedContent = processedContent.replace(pattern, valueStr);
    });
    
    return processedContent;
  }
}