import { Router, Request, Response } from 'express';
import { CostTrackingService } from '../services/CostTrackingService';
import { optionalAuth } from '../middleware/auth';

const router = Router();
const costTrackingService = new CostTrackingService();

// Get cost summary
router.get('/cost-summary', optionalAuth, async (req: Request, res: Response) => {
  try {
    const { notebookId, cellId, startDate, endDate } = req.query;
    const userId = req.user?.userId;

    const filters: any = {};
    if (userId) filters.userId = userId;
    if (notebookId) filters.notebookId = notebookId as string;
    if (cellId) filters.cellId = cellId as string;
    if (startDate) filters.startDate = new Date(startDate as string);
    if (endDate) filters.endDate = new Date(endDate as string);

    const summary = await costTrackingService.getCostSummary(filters);
    res.json(summary);
  } catch (error) {
    console.error('Error getting cost summary:', error);
    res.status(500).json({ error: 'Failed to get cost summary' });
  }
});

// Get top expensive cells
router.get('/top-expensive-cells', optionalAuth, async (req: Request, res: Response) => {
  try {
    const { notebookId, limit, days } = req.query;
    const userId = req.user?.userId;

    const filters: any = {};
    if (userId) filters.userId = userId;
    if (notebookId) filters.notebookId = notebookId as string;
    if (limit) filters.limit = parseInt(limit as string);
    if (days) filters.days = parseInt(days as string);

    const expensiveCells = await costTrackingService.getTopExpensiveCells(filters);
    res.json(expensiveCells);
  } catch (error) {
    console.error('Error getting expensive cells:', error);
    res.status(500).json({ error: 'Failed to get expensive cells' });
  }
});

// Get usage trends for user
router.get('/usage-trends', optionalAuth, async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const { days } = req.query;
    const period = days ? parseInt(days as string) : 30;

    const trends = await costTrackingService.getUserUsageTrends(userId, period);
    res.json(trends);
  } catch (error) {
    console.error('Error getting usage trends:', error);
    res.status(500).json({ error: 'Failed to get usage trends' });
  }
});

// Record execution (called internally by execution service)
router.post('/record-execution', async (req: Request, res: Response) => {
  try {
    const record = await costTrackingService.recordExecution(req.body);
    res.json(record);
  } catch (error) {
    console.error('Error recording execution:', error);
    res.status(500).json({ error: 'Failed to record execution' });
  }
});

export default router;