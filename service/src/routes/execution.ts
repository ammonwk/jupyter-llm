import { Router } from 'express';
import { ExecutionController } from '../controllers/ExecutionController';
import { optionalAuth } from '../middleware/auth';

const router = Router();
const executionController = new ExecutionController();

// Execute cell with regular response
router.post('/execute', optionalAuth, (req, res) => {
  executionController.executeCell(req, res);
});

// Execute cell with streaming response
router.post('/execute/stream', optionalAuth, (req, res) => {
  executionController.streamExecuteCell(req, res);
});

// Health check for LLM service
router.get('/health', (req, res) => {
  executionController.checkHealth(req, res);
});

export default router;