import { Router, Request, Response } from 'express';
import { PromptVersionService } from '../services/PromptVersionService';
import { optionalAuth } from '../middleware/auth';

const router = Router();
const promptVersionService = new PromptVersionService();

// Create a new prompt version
router.post('/cells/:cellId/versions', optionalAuth, async (req: Request, res: Response) => {
  try {
    const { cellId } = req.params;
    const { content, metadata } = req.body;

    if (!content) {
      return res.status(400).json({ error: 'Content is required' });
    }

    const version = await promptVersionService.createVersion(cellId, content, metadata);
    res.json(version);
  } catch (error) {
    console.error('Error creating prompt version:', error);
    res.status(500).json({ error: 'Failed to create prompt version' });
  }
});

// Get all versions for a cell
router.get('/cells/:cellId/versions', optionalAuth, async (req: Request, res: Response) => {
  try {
    const { cellId } = req.params;
    const versions = await promptVersionService.getVersions(cellId);
    res.json(versions);
  } catch (error) {
    console.error('Error fetching prompt versions:', error);
    res.status(500).json({ error: 'Failed to fetch prompt versions' });
  }
});

// Get active version for a cell
router.get('/cells/:cellId/versions/active', optionalAuth, async (req: Request, res: Response) => {
  try {
    const { cellId } = req.params;
    const version = await promptVersionService.getActiveVersion(cellId);
    res.json(version);
  } catch (error) {
    console.error('Error fetching active version:', error);
    res.status(500).json({ error: 'Failed to fetch active version' });
  }
});

// Set active version for a cell
router.put('/cells/:cellId/versions/:versionId/activate', optionalAuth, async (req: Request, res: Response) => {
  try {
    const { cellId, versionId } = req.params;
    await promptVersionService.setActiveVersion(cellId, versionId);
    res.json({ success: true });
  } catch (error) {
    console.error('Error activating version:', error);
    res.status(500).json({ error: 'Failed to activate version' });
  }
});

// Delete a version
router.delete('/versions/:versionId', optionalAuth, async (req: Request, res: Response) => {
  try {
    const { versionId } = req.params;
    const deleted = await promptVersionService.deleteVersion(versionId);
    
    if (!deleted) {
      return res.status(404).json({ error: 'Version not found' });
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting version:', error);
    res.status(500).json({ error: 'Failed to delete version' });
  }
});

// Create A/B test
router.post('/notebooks/:notebookId/ab-tests', optionalAuth, async (req: Request, res: Response) => {
  try {
    const { notebookId } = req.params;
    const { cellId, name, description, versions } = req.body;

    if (!cellId || !name || !versions || versions.length < 2) {
      return res.status(400).json({ 
        error: 'Cell ID, name, and at least 2 versions are required' 
      });
    }

    const abTest = await promptVersionService.createABTest({
      notebookId,
      cellId,
      name,
      description,
      versions,
      status: 'draft'
    });

    res.json(abTest);
  } catch (error) {
    console.error('Error creating A/B test:', error);
    res.status(500).json({ error: 'Failed to create A/B test' });
  }
});

// Get A/B tests for a notebook
router.get('/notebooks/:notebookId/ab-tests', optionalAuth, async (req: Request, res: Response) => {
  try {
    const { notebookId } = req.params;
    const tests = await promptVersionService.getABTests(notebookId);
    res.json(tests);
  } catch (error) {
    console.error('Error fetching A/B tests:', error);
    res.status(500).json({ error: 'Failed to fetch A/B tests' });
  }
});

// Get specific A/B test
router.get('/ab-tests/:testId', optionalAuth, async (req: Request, res: Response) => {
  try {
    const { testId } = req.params;
    const test = await promptVersionService.getABTest(testId);
    
    if (!test) {
      return res.status(404).json({ error: 'A/B test not found' });
    }

    res.json(test);
  } catch (error) {
    console.error('Error fetching A/B test:', error);
    res.status(500).json({ error: 'Failed to fetch A/B test' });
  }
});

// Update A/B test status
router.put('/ab-tests/:testId/status', optionalAuth, async (req: Request, res: Response) => {
  try {
    const { testId } = req.params;
    const { status } = req.body;

    if (!['draft', 'running', 'completed', 'paused'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    await promptVersionService.updateABTestStatus(testId, status);
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating A/B test status:', error);
    res.status(500).json({ error: 'Failed to update A/B test status' });
  }
});

// Get A/B test results
router.get('/ab-tests/:testId/results', optionalAuth, async (req: Request, res: Response) => {
  try {
    const { testId } = req.params;
    const results = await promptVersionService.getABTestResults(testId);
    res.json(results);
  } catch (error) {
    console.error('Error fetching A/B test results:', error);
    res.status(500).json({ error: 'Failed to fetch A/B test results' });
  }
});

// Compare versions
router.post('/versions/compare', optionalAuth, async (req: Request, res: Response) => {
  try {
    const { versionIds } = req.body;

    if (!versionIds || !Array.isArray(versionIds) || versionIds.length < 2) {
      return res.status(400).json({ 
        error: 'At least 2 version IDs are required for comparison' 
      });
    }

    const comparison = await promptVersionService.compareVersions(versionIds);
    res.json(comparison);
  } catch (error) {
    console.error('Error comparing versions:', error);
    res.status(500).json({ error: 'Failed to compare versions' });
  }
});

export default router;