import { Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { DatabaseService } from '../services/DatabaseService';
import { NotebookData, SaveNotebookRequest } from '../types';
import { ExportService, ExportFormat, ExportOptions } from '../services/ExportService';
import fs from 'fs-extra';

export class NotebookController {
  private db: DatabaseService;

  constructor() {
    this.db = new DatabaseService();
  }

  async saveNotebook(req: Request, res: Response) {
    try {
      const { name, description, cells, variables, isPublic }: SaveNotebookRequest = req.body;
      const notebookId = req.params.id || uuidv4();

      if (!name || !cells) {
        return res.status(400).json({ error: 'Name and cells are required' });
      }

      const now = Date.now();
      const notebook: NotebookData = {
        id: notebookId,
        name,
        description: description || '',
        cells: cells.map((cell, index) => ({
          ...cell,
          position: index,
          updatedAt: now
        })),
        variables: variables || [],
        isPublic: isPublic || false,
        createdAt: req.params.id ? (await this.db.getNotebook(notebookId))?.createdAt || now : now,
        updatedAt: now,
        metadata: {
          totalExecutions: cells.reduce((sum, cell) => sum + (cell.executionCount || 0), 0),
          lastExecutionTime: Math.max(...cells.map(cell => 
            cell.outputs.length > 0 ? cell.outputs[cell.outputs.length - 1].timestamp || 0 : 0
          ), 0) || undefined
        }
      };

      const savedNotebook = await this.db.saveNotebook(notebook);
      res.json(savedNotebook);

    } catch (error) {
      console.error('Error saving notebook:', error);
      res.status(500).json({
        error: 'Failed to save notebook',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  async getNotebook(req: Request, res: Response) {
    try {
      const { id } = req.params;

      if (!id) {
        return res.status(400).json({ error: 'Notebook ID is required' });
      }

      const notebook = await this.db.getNotebook(id);

      if (!notebook) {
        return res.status(404).json({ error: 'Notebook not found' });
      }

      res.json(notebook);

    } catch (error) {
      console.error('Error fetching notebook:', error);
      res.status(500).json({
        error: 'Failed to fetch notebook',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  async listNotebooks(req: Request, res: Response) {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;
      const search = req.query.search as string;

      let notebooks;
      if (search) {
        notebooks = await this.db.searchNotebooks(search, limit);
      } else {
        notebooks = await this.db.listNotebooks(limit, offset);
      }

      res.json(notebooks);

    } catch (error) {
      console.error('Error listing notebooks:', error);
      res.status(500).json({
        error: 'Failed to list notebooks',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  async deleteNotebook(req: Request, res: Response) {
    try {
      const { id } = req.params;

      if (!id) {
        return res.status(400).json({ error: 'Notebook ID is required' });
      }

      const deleted = await this.db.deleteNotebook(id);

      if (!deleted) {
        return res.status(404).json({ error: 'Notebook not found' });
      }

      res.json({ success: true, message: 'Notebook deleted successfully' });

    } catch (error) {
      console.error('Error deleting notebook:', error);
      res.status(500).json({
        error: 'Failed to delete notebook',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  async getPublicNotebooks(req: Request, res: Response) {
    try {
      const limit = parseInt(req.query.limit as string) || 20;
      const notebooks = await this.db.getPublicNotebooks(limit);
      res.json(notebooks);

    } catch (error) {
      console.error('Error fetching public notebooks:', error);
      res.status(500).json({
        error: 'Failed to fetch public notebooks',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  async getSharedNotebook(req: Request, res: Response) {
    try {
      const { id } = req.params;

      if (!id) {
        return res.status(400).json({ error: 'Notebook ID is required' });
      }

      const notebook = await this.db.getNotebook(id);

      if (!notebook) {
        return res.status(404).json({ error: 'Notebook not found' });
      }

      // Only allow access to public notebooks via shared route
      if (!notebook.isPublic) {
        return res.status(403).json({ error: 'This notebook is not publicly shared' });
      }

      res.json(notebook);

    } catch (error) {
      console.error('Error fetching shared notebook:', error);
      res.status(500).json({
        error: 'Failed to fetch shared notebook',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  async createNotebook(req: Request, res: Response) {
    try {
      const { name, description } = req.body;

      if (!name) {
        return res.status(400).json({ error: 'Name is required' });
      }

      const now = Date.now();
      const notebook: NotebookData = {
        id: uuidv4(),
        name,
        description: description || '',
        cells: [],
        variables: [],
        isPublic: false,
        createdAt: now,
        updatedAt: now,
        metadata: {}
      };

      const savedNotebook = await this.db.saveNotebook(notebook);
      res.status(201).json(savedNotebook);

    } catch (error) {
      console.error('Error creating notebook:', error);
      res.status(500).json({
        error: 'Failed to create notebook',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  async duplicateNotebook(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { name } = req.body;

      const originalNotebook = await this.db.getNotebook(id);
      if (!originalNotebook) {
        return res.status(404).json({ error: 'Original notebook not found' });
      }

      const now = Date.now();
      const duplicatedNotebook: NotebookData = {
        ...originalNotebook,
        id: uuidv4(),
        name: name || `${originalNotebook.name} (Copy)`,
        isPublic: false, // Copies are private by default
        createdAt: now,
        updatedAt: now,
        // Clear execution history
        cells: originalNotebook.cells.map(cell => ({
          ...cell,
          outputs: [],
          executionState: 'idle' as const,
          executionCount: null,
          updatedAt: now
        })),
        variables: [], // Clear variables
        metadata: {}
      };

      const savedNotebook = await this.db.saveNotebook(duplicatedNotebook);
      res.status(201).json(savedNotebook);

    } catch (error) {
      console.error('Error duplicating notebook:', error);
      res.status(500).json({
        error: 'Failed to duplicate notebook',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  async exportNotebook(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const format = (req.query.format as string) || 'json';
      const includeOutputs = (req.query.includeOutputs as string) || 'true';
      const includeVariables = (req.query.includeVariables as string) || 'true';
      const title = req.query.title as string;

      if (!id) {
        return res.status(400).json({ error: 'Notebook ID is required' });
      }

      // Validate format
      if (!['json', 'pdf', 'csv'].includes(format)) {
        return res.status(400).json({ 
          error: 'Invalid format. Supported formats: json, pdf, csv' 
        });
      }

      const notebook = await this.db.getNotebook(id);
      if (!notebook) {
        return res.status(404).json({ error: 'Notebook not found' });
      }

      const exportOptions: ExportOptions = {
        format: format as ExportFormat,
        includeOutputs: includeOutputs === 'true',
        includeVariables: includeVariables === 'true',
        title: title
      };

      const { filePath, fileName, mimeType } = await ExportService.exportNotebook(
        notebook, 
        exportOptions
      );

      // Set appropriate headers
      res.setHeader('Content-Type', mimeType);
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);

      // Stream the file
      const fileStream = fs.createReadStream(filePath);
      fileStream.pipe(res);

      // Clean up the file after streaming (with a delay to ensure streaming completes)
      fileStream.on('end', () => {
        setTimeout(async () => {
          try {
            await fs.remove(filePath);
          } catch (error) {
            console.warn('Failed to clean up export file:', error);
          }
        }, 1000);
      });

    } catch (error) {
      console.error('Error exporting notebook:', error);
      res.status(500).json({
        error: 'Failed to export notebook',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
}