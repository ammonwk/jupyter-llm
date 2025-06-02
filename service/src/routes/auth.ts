import { Router, Request, Response } from 'express';
import { AuthService } from '../services/AuthService';
import { LoginRequest, SignupRequest } from '../types/user.types';

const router = Router();
const authService = new AuthService();

router.post('/signup', async (req: Request, res: Response) => {
  try {
    const data: SignupRequest = req.body;
    
    // Basic validation
    if (!data.email || !data.password || !data.username) {
      return res.status(400).json({ error: 'Email, username, and password are required' });
    }

    if (data.password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long' });
    }

    const result = await authService.signup(data);
    res.json(result);
  } catch (error: any) {
    if (error.message.includes('already')) {
      return res.status(409).json({ error: error.message });
    }
    console.error('Signup error:', error);
    res.status(500).json({ error: 'Failed to create account' });
  }
});

router.post('/login', async (req: Request, res: Response) => {
  try {
    const data: LoginRequest = req.body;
    
    // Basic validation
    if (!data.email || !data.password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const result = await authService.login(data);
    res.json(result);
  } catch (error: any) {
    if (error.message === 'Invalid email or password') {
      return res.status(401).json({ error: error.message });
    }
    console.error('Login error:', error);
    res.status(500).json({ error: 'Failed to login' });
  }
});

router.get('/me', async (req: Request, res: Response) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    const payload = await authService.validateToken(token);
    const user = await authService.getUserById(payload.userId);
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ user });
  } catch (error) {
    return res.status(403).json({ error: 'Invalid or expired token' });
  }
});

export default router;