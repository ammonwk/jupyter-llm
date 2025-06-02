import { Router } from 'express';
import { TemplateController } from '../controllers/TemplateController';

const router = Router();
const templateController = new TemplateController();

// Get all templates (with filtering)
router.get('/', (req, res) => {
  templateController.getTemplates(req, res);
});

// Get template categories
router.get('/categories', (req, res) => {
  templateController.getCategories(req, res);
});

// Get specific template
router.get('/:id', (req, res) => {
  templateController.getTemplate(req, res);
});

// Use template (get template data for creating notebook)
router.post('/:id/use', (req, res) => {
  templateController.useTemplate(req, res);
});

// Create new template
router.post('/', (req, res) => {
  templateController.createTemplate(req, res);
});

export default router;