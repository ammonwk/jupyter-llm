import { MongoClient, Db, Collection } from 'mongodb';
import { Template, TemplateSummary } from '../types/template';

export class TemplateService {
  private client: MongoClient | null = null;
  private db: Db | null = null;
  private templates: Collection<Template> | null = null;
  private connectionPromise: Promise<void> | null = null;

  constructor() {
    this.connectionPromise = this.connect();
  }

  private async connect(): Promise<void> {
    try {
      const mongoUrl = process.env.MONGODB_URI;
      if (!mongoUrl) {
        throw new Error('MONGODB_URI environment variable is not set');
      }
      this.client = new MongoClient(mongoUrl);
      await this.client.connect();
      
      this.db = this.client.db();
      this.templates = this.db.collection<Template>('templates');
      
      // Create indexes for better performance
      await this.templates.createIndex({ name: 'text', description: 'text', tags: 'text' });
      await this.templates.createIndex({ category: 1 });
      await this.templates.createIndex({ difficulty: 1 });
      await this.templates.createIndex({ isOfficial: 1 });
      await this.templates.createIndex({ usageCount: -1 });
      
      console.log('✅ TemplateService connected to MongoDB');
    } catch (error) {
      console.error('❌ TemplateService MongoDB connection error:', error);
      throw error;
    }
  }

  private async ensureConnected(): Promise<void> {
    if (this.connectionPromise) {
      await this.connectionPromise;
    }
    if (!this.templates) {
      throw new Error('Templates collection not connected');
    }
  }

  async getTemplates(options?: {
    category?: string;
    difficulty?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<TemplateSummary[]> {
    await this.ensureConnected();

    try {
      let query: any = {};

      if (options?.category) {
        query.category = options.category;
      }

      if (options?.difficulty) {
        query.difficulty = options.difficulty;
      }

      if (options?.search) {
        query.$text = { $search: options.search };
      }

      const templates = await this.templates!
        .find(query, {
          projection: {
            id: 1,
            name: 1,
            description: 1,
            category: 1,
            difficulty: 1,
            tags: 1,
            estimatedTime: 1,
            usageCount: 1,
            isOfficial: 1,
            cells: { $size: '$cells' }
          }
        })
        .sort(options?.search ? { score: { $meta: 'textScore' } } : { usageCount: -1, isOfficial: -1 })
        .skip(options?.offset || 0)
        .limit(options?.limit || 50)
        .toArray();

      return templates.map(template => ({
        id: template.id,
        name: template.name,
        description: template.description,
        category: template.category,
        difficulty: template.difficulty,
        tags: template.tags,
        estimatedTime: template.estimatedTime,
        usageCount: template.usageCount,
        isOfficial: template.isOfficial,
        cellCount: Array.isArray(template.cells) ? template.cells.length : 0
      }));
    } catch (error) {
      console.error('Error listing templates:', error);
      throw new Error('Failed to list templates');
    }
  }

  async getTemplate(id: string): Promise<Template | null> {
    await this.ensureConnected();

    try {
      const template = await this.templates!.findOne({ id });
      return template;
    } catch (error) {
      console.error('Error fetching template:', error);
      throw new Error('Failed to fetch template');
    }
  }

  async createTemplate(template: Omit<Template, 'id' | 'usageCount' | 'createdAt' | 'updatedAt'>): Promise<Template> {
    await this.ensureConnected();

    try {
      const now = Date.now();
      const newTemplate: Template = {
        ...template,
        id: `template-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        usageCount: 0,
        createdAt: now,
        updatedAt: now,
      };

      await this.templates!.insertOne(newTemplate);
      return newTemplate;
    } catch (error) {
      console.error('Error creating template:', error);
      throw new Error('Failed to create template');
    }
  }

  async incrementUsage(id: string): Promise<void> {
    await this.ensureConnected();

    try {
      await this.templates!.updateOne(
        { id },
        { $inc: { usageCount: 1 } }
      );
    } catch (error) {
      console.error('Error incrementing template usage:', error);
      // Don't throw - this is non-critical
    }
  }

  async getCategories(): Promise<string[]> {
    await this.ensureConnected();

    try {
      const categories = await this.templates!.distinct('category');
      return categories.sort();
    } catch (error) {
      console.error('Error fetching categories:', error);
      throw new Error('Failed to fetch categories');
    }
  }

  async deleteTemplate(id: string): Promise<boolean> {
    await this.ensureConnected();

    try {
      const result = await this.templates!.deleteOne({ id });
      return result.deletedCount > 0;
    } catch (error) {
      console.error('Error deleting template:', error);
      throw new Error('Failed to delete template');
    }
  }

  async isConnected(): Promise<boolean> {
    try {
      await this.ensureConnected();
      return this.client !== null && this.db !== null && this.templates !== null;
    } catch {
      return false;
    }
  }

  async close(): Promise<void> {
    if (this.client) {
      await this.client.close();
      console.log('🔌 TemplateService disconnected from MongoDB');
    }
  }
}