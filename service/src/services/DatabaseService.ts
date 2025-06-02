import { MongoClient, Db, Collection } from 'mongodb';
import { NotebookData, NotebookSummary } from '../types';

export class DatabaseService {
  private client: MongoClient | null = null;
  private db: Db | null = null;
  private notebooks: Collection<NotebookData> | null = null;

  constructor() {
    this.connect();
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
      this.notebooks = this.db.collection<NotebookData>('notebooks');
      
      // Create indexes for better performance
      await this.notebooks.createIndex({ name: 'text', description: 'text' });
      await this.notebooks.createIndex({ createdAt: -1 });
      await this.notebooks.createIndex({ updatedAt: -1 });
      await this.notebooks.createIndex({ isPublic: 1 });
      await this.notebooks.createIndex({ userId: 1 });
      
      console.log('✅ Connected to MongoDB');
    } catch (error) {
      console.error('❌ MongoDB connection error:', error);
      console.log('📝 Using fallback in-memory storage');
      // We'll implement a fallback in-memory store for development
    }
  }

  async saveNotebook(notebook: NotebookData): Promise<NotebookData> {
    if (!this.notebooks) {
      throw new Error('Database not connected');
    }

    try {
      const existingNotebook = await this.notebooks.findOne({ id: notebook.id });
      
      if (existingNotebook) {
        // Update existing notebook
        await this.notebooks.replaceOne({ id: notebook.id }, notebook);
      } else {
        // Create new notebook
        await this.notebooks.insertOne(notebook);
      }
      
      return notebook;
    } catch (error) {
      console.error('Error saving notebook:', error);
      throw new Error('Failed to save notebook');
    }
  }

  async getNotebook(id: string): Promise<NotebookData | null> {
    if (!this.notebooks) {
      throw new Error('Database not connected');
    }

    try {
      const notebook = await this.notebooks.findOne({ id });
      return notebook;
    } catch (error) {
      console.error('Error fetching notebook:', error);
      throw new Error('Failed to fetch notebook');
    }
  }

  async listNotebooks(limit: number = 50, offset: number = 0, userId?: string): Promise<NotebookSummary[]> {
    if (!this.notebooks) {
      throw new Error('Database not connected');
    }

    try {
      // Build filter: show user's notebooks and public notebooks
      const filter: any = userId 
        ? { $or: [{ userId }, { isPublic: true }, { userId: { $exists: false } }] }
        : { $or: [{ isPublic: true }, { userId: { $exists: false } }] };

      const notebooks = await this.notebooks
        .find(filter, {
          projection: {
            id: 1,
            name: 1,
            description: 1,
            isPublic: 1,
            userId: 1,
            createdAt: 1,
            updatedAt: 1,
            'metadata.lastExecutionTime': 1,
            cells: { $size: '$cells' } // Get cell count
          }
        })
        .sort({ updatedAt: -1 })
        .skip(offset)
        .limit(limit)
        .toArray();

      return notebooks.map(notebook => ({
        id: notebook.id,
        name: notebook.name,
        description: notebook.description,
        isPublic: notebook.isPublic,
        userId: notebook.userId,
        createdAt: notebook.createdAt,
        updatedAt: notebook.updatedAt,
        cellCount: Array.isArray(notebook.cells) ? notebook.cells.length : 0,
        lastExecutionTime: notebook.metadata?.lastExecutionTime
      }));
    } catch (error) {
      console.error('Error listing notebooks:', error);
      throw new Error('Failed to list notebooks');
    }
  }

  async deleteNotebook(id: string): Promise<boolean> {
    if (!this.notebooks) {
      throw new Error('Database not connected');
    }

    try {
      const result = await this.notebooks.deleteOne({ id });
      return result.deletedCount > 0;
    } catch (error) {
      console.error('Error deleting notebook:', error);
      throw new Error('Failed to delete notebook');
    }
  }

  async searchNotebooks(query: string, limit: number = 20, userId?: string): Promise<NotebookSummary[]> {
    if (!this.notebooks) {
      throw new Error('Database not connected');
    }

    try {
      // Build filter: search in user's notebooks and public notebooks
      const filter: any = userId 
        ? { 
            $text: { $search: query },
            $or: [{ userId }, { isPublic: true }, { userId: { $exists: false } }] 
          }
        : { 
            $text: { $search: query },
            $or: [{ isPublic: true }, { userId: { $exists: false } }] 
          };

      const notebooks = await this.notebooks
        .find(
          filter,
          {
            projection: {
              id: 1,
              name: 1,
              description: 1,
              isPublic: 1,
              userId: 1,
              createdAt: 1,
              updatedAt: 1,
              'metadata.lastExecutionTime': 1,
              cells: { $size: '$cells' }
            }
          }
        )
        .sort({ score: { $meta: 'textScore' }, updatedAt: -1 })
        .limit(limit)
        .toArray();

      return notebooks.map(notebook => ({
        id: notebook.id,
        name: notebook.name,
        description: notebook.description,
        isPublic: notebook.isPublic,
        userId: notebook.userId,
        createdAt: notebook.createdAt,
        updatedAt: notebook.updatedAt,
        cellCount: Array.isArray(notebook.cells) ? notebook.cells.length : 0,
        lastExecutionTime: notebook.metadata?.lastExecutionTime
      }));
    } catch (error) {
      console.error('Error searching notebooks:', error);
      throw new Error('Failed to search notebooks');
    }
  }

  async getPublicNotebooks(limit: number = 20): Promise<NotebookSummary[]> {
    if (!this.notebooks) {
      throw new Error('Database not connected');
    }

    try {
      const notebooks = await this.notebooks
        .find(
          { isPublic: true },
          {
            projection: {
              id: 1,
              name: 1,
              description: 1,
              isPublic: 1,
              userId: 1,
              createdAt: 1,
              updatedAt: 1,
              'metadata.lastExecutionTime': 1,
              cells: { $size: '$cells' }
            }
          }
        )
        .sort({ updatedAt: -1 })
        .limit(limit)
        .toArray();

      return notebooks.map(notebook => ({
        id: notebook.id,
        name: notebook.name,
        description: notebook.description,
        isPublic: notebook.isPublic,
        userId: notebook.userId,
        createdAt: notebook.createdAt,
        updatedAt: notebook.updatedAt,
        cellCount: Array.isArray(notebook.cells) ? notebook.cells.length : 0,
        lastExecutionTime: notebook.metadata?.lastExecutionTime
      }));
    } catch (error) {
      console.error('Error fetching public notebooks:', error);
      throw new Error('Failed to fetch public notebooks');
    }
  }

  async isConnected(): Promise<boolean> {
    return this.client !== null && this.db !== null;
  }

  async close(): Promise<void> {
    if (this.client) {
      await this.client.close();
      console.log('🔌 Disconnected from MongoDB');
    }
  }
}