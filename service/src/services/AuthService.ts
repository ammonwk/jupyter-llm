import { MongoClient, Db, Collection } from 'mongodb';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { User, UserDTO, LoginRequest, SignupRequest, AuthResponse, JWTPayload } from '../types/user.types';

export class AuthService {
  private db: Db;
  private usersCollection: Collection<User>;
  private jwtSecret: string;

  constructor() {
    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) {
      throw new Error('MONGODB_URI environment variable is not set');
    }
    const client = new MongoClient(mongoUri);
    this.db = client.db();
    this.usersCollection = this.db.collection<User>('users');
    this.jwtSecret = process.env.JWT_SECRET || 'default-jwt-secret-change-in-production';
    
    this.initializeIndexes();
  }

  private async initializeIndexes() {
    try {
      await this.usersCollection.createIndex({ email: 1 }, { unique: true });
      await this.usersCollection.createIndex({ username: 1 }, { unique: true });
    } catch (error) {
      console.error('Error creating indexes:', error);
    }
  }

  async signup(data: SignupRequest): Promise<AuthResponse> {
    const { username, email, password } = data;

    // Check if user already exists
    const existingUser = await this.usersCollection.findOne({
      $or: [{ email }, { username }]
    });

    if (existingUser) {
      if (existingUser.email === email) {
        throw new Error('Email already registered');
      }
      throw new Error('Username already taken');
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    // Create user
    const user: User = {
      id: uuidv4(),
      username,
      email,
      passwordHash,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    await this.usersCollection.insertOne(user);

    // Generate token
    const token = this.generateToken(user);
    const userDTO = this.toUserDTO(user);

    return { user: userDTO, token };
  }

  async login(data: LoginRequest): Promise<AuthResponse> {
    const { email, password } = data;

    // Find user
    const user = await this.usersCollection.findOne({ email });
    if (!user) {
      throw new Error('Invalid email or password');
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.passwordHash);
    if (!isValidPassword) {
      throw new Error('Invalid email or password');
    }

    // Generate token
    const token = this.generateToken(user);
    const userDTO = this.toUserDTO(user);

    return { user: userDTO, token };
  }

  async validateToken(token: string): Promise<JWTPayload> {
    try {
      const decoded = jwt.verify(token, this.jwtSecret) as JWTPayload;
      return decoded;
    } catch (error) {
      throw new Error('Invalid token');
    }
  }

  async getUserById(userId: string): Promise<UserDTO | null> {
    const user = await this.usersCollection.findOne({ id: userId });
    return user ? this.toUserDTO(user) : null;
  }

  private generateToken(user: User): string {
    const payload: JWTPayload = {
      userId: user.id,
      email: user.email,
      username: user.username
    };

    return jwt.sign(payload, this.jwtSecret, { expiresIn: '7d' });
  }

  private toUserDTO(user: User): UserDTO {
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      createdAt: user.createdAt
    };
  }
}