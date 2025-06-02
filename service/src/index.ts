import express from 'express';
import compression from 'compression';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import cors from 'cors';
import path from 'path';

// Load environment variables
import dotenv from 'dotenv';

dotenv.config();

// Import routes
import executionRoutes from './routes/execution';
import notebookRoutes from './routes/notebooks';
import templateRoutes from './routes/templates';
import authRoutes from './routes/auth';
import promptVersionRoutes from './routes/prompt-versions';
import analyticsRoutes from './routes/analytics';

// Import seeding
import { seedTemplates } from './scripts/seedTemplates';

const app = express();
const PORT = process.env.PORT || 8007;

// Middleware
app.use(compression());
app.use(helmet({
  crossOriginEmbedderPolicy: false,
  contentSecurityPolicy: false, // Disable CSP for development
}));

// CORS configuration
app.use(cors({
  origin: process.env.FRONTEND_URL || ['http://localhost:5173', 'http://localhost:8007'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'Cache-Control'],
}));

app.use(express.json({ limit: '10mb' }));

// Rate limiting - more generous for development
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // Increased for development
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', limiter);

// Static files - serving the frontend build
const staticFilesPath = path.join(__dirname, 'public');
app.use(express.static(staticFilesPath));

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/cells', executionRoutes);
app.use('/api/notebooks', notebookRoutes);
app.use('/api/templates', templateRoutes);
app.use('/api/prompt-versions', promptVersionRoutes);
app.use('/api/analytics', analyticsRoutes);

app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// Handle all other requests by serving the frontend's index.html
app.get('*', (req, res) => {
  console.log(`Serving frontend for request: ${req.originalUrl}`);
  const indexPath = path.join(staticFilesPath, 'index.html');
  res.sendFile(indexPath, (err) => {
    if (err) {
      res.status(404).send('Frontend not found. Run `npm run build` in the root directory.');
    }
  });
});

// Error handling middleware
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
});

// Start server
app.listen(PORT, async () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📁 Serving frontend from: ${staticFilesPath}`);
  console.log(`🔑 OpenRouter API key: ${process.env.OPENROUTER_API_KEY ? 'configured' : 'not configured'}`);
  
  // Seed templates on startup
  try {
    await seedTemplates();
  } catch (error) {
    console.warn('Template seeding failed (non-critical):', error);
  }
});
