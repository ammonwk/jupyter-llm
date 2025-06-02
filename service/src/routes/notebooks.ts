import { Router } from 'express';
import { NotebookController } from '../controllers/NotebookController';
import { authenticateToken, optionalAuth } from '../middleware/auth';

const router = Router();
const notebookController = new NotebookController();

// Create new notebook (authentication optional - anonymous users can create)
router.post('/', optionalAuth, (req, res) => {
  notebookController.createNotebook(req, res);
});

// List notebooks (authentication optional - shows user's notebooks if authenticated)
router.get('/', optionalAuth, (req, res) => {
  notebookController.listNotebooks(req, res);
});

// Get public notebooks (no auth required)
router.get('/public', (req, res) => {
  notebookController.getPublicNotebooks(req, res);
});

// Get shared notebook (public access)
router.get('/shared/:id', (req, res) => {
  notebookController.getSharedNotebook(req, res);
});

// Get specific notebook (auth optional - checks ownership)
router.get('/:id', optionalAuth, (req, res) => {
  notebookController.getNotebook(req, res);
});

// Save/update notebook (auth optional - checks ownership)
router.put('/:id', optionalAuth, (req, res) => {
  notebookController.saveNotebook(req, res);
});

// Delete notebook (auth optional - checks ownership)
router.delete('/:id', optionalAuth, (req, res) => {
  notebookController.deleteNotebook(req, res);
});

// Duplicate notebook (auth optional)
router.post('/:id/duplicate', optionalAuth, (req, res) => {
  notebookController.duplicateNotebook(req, res);
});

// Export notebook (auth optional - checks ownership for private notebooks)
router.get('/:id/export', optionalAuth, (req, res) => {
  notebookController.exportNotebook(req, res);
});

export default router;