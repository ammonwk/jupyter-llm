import { Router } from 'express';
import { ExecutionController } from '../controllers/ExecutionController';

const router = Router();
const executionController = new ExecutionController();

// Execute cell with regular response
router.post('/execute', (req, res) => {
  executionController.executeCell(req, res);
});

// Execute cell with streaming response
router.post('/execute/stream', (req, res) => {
  executionController.streamExecuteCell(req, res);
});

// Health check for LLM service
router.get('/health', (req, res) => {
  executionController.checkHealth(req, res);
});

export default router;