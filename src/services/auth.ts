interface LoginData {
  email: string;
  password: string;
}

interface SignupData {
  username: string;
  email: string;
  password: string;
}

interface AuthResponse {
  user: {
    id: string;
    username: string;
    email: string;
    createdAt: number;
  };
  token: string;
}

interface User {
  id: string;
  username: string;
  email: string;
  createdAt: number;
}

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8007/api';

class AuthService {
  private token: string | null = null;
  private user: User | null = null;

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage() {
    const token = localStorage.getItem('auth_token');
    const userStr = localStorage.getItem('auth_user');
    
    if (token && userStr) {
      this.token = token;
      this.user = JSON.parse(userStr);
    }
  }

  private saveToStorage() {
    if (this.token && this.user) {
      localStorage.setItem('auth_token', this.token);
      localStorage.setItem('auth_user', JSON.stringify(this.user));
    } else {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('auth_user');
    }
  }

  async login(data: LoginData): Promise<AuthResponse> {
    const response = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Login failed');
    }

    const result: AuthResponse = await response.json();
    this.token = result.token;
    this.user = result.user;
    this.saveToStorage();

    return result;
  }

  async signup(data: SignupData): Promise<AuthResponse> {
    const response = await fetch(`${API_BASE}/auth/signup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Signup failed');
    }

    const result: AuthResponse = await response.json();
    this.token = result.token;
    this.user = result.user;
    this.saveToStorage();

    return result;
  }

  async logout() {
    this.token = null;
    this.user = null;
    this.saveToStorage();
  }

  async getCurrentUser(): Promise<User | null> {
    if (!this.token) return null;

    try {
      const response = await fetch(`${API_BASE}/auth/me`, {
        headers: {
          'Authorization': `Bearer ${this.token}`,
        },
      });

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          // Token is invalid, clear auth
          await this.logout();
        }
        return null;
      }

      const data = await response.json();
      this.user = data.user;
      this.saveToStorage();
      return this.user;
    } catch (error) {
      console.error('Error fetching current user:', error);
      return null;
    }
  }

  getToken(): string | null {
    return this.token;
  }

  getUser(): User | null {
    return this.user;
  }

  isAuthenticated(): boolean {
    return !!this.token && !!this.user;
  }

  // Add auth headers to fetch requests
  getAuthHeaders(): HeadersInit {
    if (!this.token) return {};
    return {
      'Authorization': `Bearer ${this.token}`,
    };
  }
}

export const authService = new AuthService();
export type { User, LoginData, SignupData, AuthResponse };