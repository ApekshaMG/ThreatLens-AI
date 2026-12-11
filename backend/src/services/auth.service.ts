import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { RowDataPacket } from 'mysql2/promise';
import { execute, query } from '../config/database';
import { env } from '../config/env';
import { AppError } from '../middleware/error.middleware';
import { AuthUserDTO, UserRecord, UserRole } from '../types';

interface UserRow extends RowDataPacket, UserRecord {}

function toUserDTO(user: UserRecord): AuthUserDTO {
  return {
    id: user.id,
    fullName: user.full_name,
    email: user.email,
    role: user.role,
    organization: user.organization,
    avatarColor: user.avatar_color,
    lastLoginAt: user.last_login_at ? new Date(user.last_login_at).toISOString() : null,
  };
}

function signToken(user: UserRecord): string {
  return jwt.sign(
    {
      userId: user.id,
      email: user.email,
      role: user.role,
    },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn as jwt.SignOptions['expiresIn'] }
  );
}

export const authService = {
  async register(input: {
    fullName: string;
    email: string;
    password: string;
    organization?: string;
    role?: UserRole;
  }): Promise<{ user: AuthUserDTO; token: string }> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await query<UserRow[]>(
      'SELECT id FROM Users WHERE email = ? LIMIT 1',
      [normalizedEmail]
    );

    if (existing.length > 0) {
      throw new AppError('An analyst account with this email already exists.', 409);
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    const assignedRole: UserRole = input.role === 'VIEWER' ? 'VIEWER' : 'SOC_ANALYST';
    const colors = ['#06b6d4', '#8b5cf6', '#10b981', '#3b82f6', '#f59e0b'];
    const avatarColor = colors[Math.floor(Math.random() * colors.length)];

    const result = await execute(
      `INSERT INTO Users (full_name, email, password_hash, role, organization, avatar_color, last_login_at)
       VALUES (?, ?, ?, ?, ?, ?, NOW())`,
      [
        input.fullName.trim(),
        normalizedEmail,
        passwordHash,
        assignedRole,
        input.organization?.trim() || 'ThreatLens SOC',
        avatarColor,
      ]
    );

    const createdRows = await query<UserRow[]>(
      'SELECT * FROM Users WHERE id = ? LIMIT 1',
      [result.insertId]
    );
    const user = createdRows[0];

    return {
      user: toUserDTO(user),
      token: signToken(user),
    };
  },

  async login(email: string, password: string): Promise<{ user: AuthUserDTO; token: string }> {
    const normalizedEmail = email.trim().toLowerCase();
    const rows = await query<UserRow[]>(
      'SELECT * FROM Users WHERE email = ? AND is_active = 1 LIMIT 1',
      [normalizedEmail]
    );

    if (rows.length === 0) {
      throw new AppError('Invalid email or password.', 401);
    }

    const user = rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      throw new AppError('Invalid email or password.', 401);
    }

    await execute('UPDATE Users SET last_login_at = NOW() WHERE id = ?', [user.id]);
    user.last_login_at = new Date();

    return {
      user: toUserDTO(user),
      token: signToken(user),
    };
  },

  async getProfile(userId: number): Promise<AuthUserDTO> {
    const rows = await query<UserRow[]>(
      'SELECT * FROM Users WHERE id = ? LIMIT 1',
      [userId]
    );
    if (rows.length === 0) {
      throw new AppError('User account not found.', 404);
    }
    return toUserDTO(rows[0]);
  },

  async updateProfile(
    userId: number,
    updates: { fullName?: string; organization?: string }
  ): Promise<AuthUserDTO> {
    await execute(
      `UPDATE Users
       SET full_name = COALESCE(?, full_name),
           organization = COALESCE(?, organization)
       WHERE id = ?`,
      [updates.fullName?.trim() || null, updates.organization?.trim() || null, userId]
    );
    return this.getProfile(userId);
  },

  async ensureSeededPasswords(): Promise<void> {
    const rows = await query<UserRow[]>(
      "SELECT id FROM Users WHERE password_hash = '$2a$10$SEED_INITIALIZE_ON_BOOT'"
    );
    if (rows.length === 0) return;

    const hash = await bcrypt.hash(env.seedDefaultPassword, 10);
    await execute(
      "UPDATE Users SET password_hash = ? WHERE password_hash = '$2a$10$SEED_INITIALIZE_ON_BOOT'",
      [hash]
    );
  },
};
