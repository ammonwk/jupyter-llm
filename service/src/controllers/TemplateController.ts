import { Request, Response } from 'express';
import { TemplateService } from '../services/TemplateService';

export class TemplateController {
  private templateService: TemplateService;

  constructor() {
    this.templateService = new TemplateService();
  }

  async getTemplates(req: Request, res: Response) {
    try {
      const category = req.query.category as string;
      const difficulty = req.query.difficulty as string;
      const search = req.query.search as string;
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;

      const templates = await this.templateService.getTemplates({
        category,
        difficulty,
        search,
        limit,
        offset,
      });

      res.json(templates);
    } catch (error) {
      console.error('Error listing templates:', error);
      res.status(500).json({
        error: 'Failed to list templates',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  async getTemplate(req: Request, res: Response) {
    try {
      const { id } = req.params;

      if (!id) {
        return res.status(400).json({ error: 'Template ID is required' });
      }

      const template = await this.templateService.getTemplate(id);

      if (!template) {
        return res.status(404).json({ error: 'Template not found' });
      }

      res.json(template);
    } catch (error) {
      console.error('Error fetching template:', error);
      res.status(500).json({
        error: 'Failed to fetch template',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  async useTemplate(req: Request, res: Response) {
    try {
      const { id } = req.params;

      if (!id) {
        return res.status(400).json({ error: 'Template ID is required' });
      }

      const template = await this.templateService.getTemplate(id);

      if (!template) {
        return res.status(404).json({ error: 'Template not found' });
      }

      // Increment usage count (non-blocking)
      this.templateService.incrementUsage(id).catch(err => 
        console.warn('Failed to increment template usage:', err)
      );

      // Return template data for creating a new notebook
      res.json({
        name: template.name,
        description: template.description,
        cells: template.cells.map((cell, index) => ({
          ...cell,
          id: `cell-${Date.now()}-${index}`,
          outputs: [], // Clear any outputs
          executionState: 'idle',
          executionCount: null,
          position: index,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        })),
        variables: [], // Start with empty variables
      });
    } catch (error) {
      console.error('Error using template:', error);
      res.status(500).json({
        error: 'Failed to use template',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  async getCategories(req: Request, res: Response) {
    try {
      const categories = await this.templateService.getCategories();
      res.json(categories);
    } catch (error) {
      console.error('Error fetching categories:', error);
      res.status(500).json({
        error: 'Failed to fetch categories',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  async createTemplate(req: Request, res: Response) {
    try {
      const templateData = req.body;

      if (!templateData.name || !templateData.cells) {
        return res.status(400).json({ error: 'Name and cells are required' });
      }

      const template = await this.templateService.createTemplate({
        ...templateData,
        isOfficial: false, // User-created templates are not official by default
      });

      res.status(201).json(template);
    } catch (error) {
      console.error('Error creating template:', error);
      res.status(500).json({
        error: 'Failed to create template',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
}