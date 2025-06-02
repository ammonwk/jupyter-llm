export interface User {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  createdAt: number;
  updatedAt: number;
}

export interface UserDTO {
  id: string;
  username: string;
  email: string;
  createdAt: number;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface SignupRequest {
  username: string;
  email: string;
  password: string;
}

export interface AuthResponse {
  user: UserDTO;
  token: string;
}

export interface JWTPayload {
  userId: string;
  email: string;
  username: string;
}