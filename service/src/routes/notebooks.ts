import { Router } from 'express';
import { NotebookController } from '../controllers/NotebookController';

const router = Router();
const notebookController = new NotebookController();

// Create new notebook
router.post('/', (req, res) => {
  notebookController.createNotebook(req, res);
});

// List notebooks (with search support)
router.get('/', (req, res) => {
  notebookController.listNotebooks(req, res);
});

// Get public notebooks
router.get('/public', (req, res) => {
  notebookController.getPublicNotebooks(req, res);
});

// Get shared notebook (public access)
router.get('/shared/:id', (req, res) => {
  notebookController.getSharedNotebook(req, res);
});

// Get specific notebook
router.get('/:id', (req, res) => {
  notebookController.getNotebook(req, res);
});

// Save/update notebook
router.put('/:id', (req, res) => {
  notebookController.saveNotebook(req, res);
});

// Delete notebook
router.delete('/:id', (req, res) => {
  notebookController.deleteNotebook(req, res);
});

// Duplicate notebook
router.post('/:id/duplicate', (req, res) => {
  notebookController.duplicateNotebook(req, res);
});

// Export notebook
router.get('/:id/export', (req, res) => {
  notebookController.exportNotebook(req, res);
});

export default router;