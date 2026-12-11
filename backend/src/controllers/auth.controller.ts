import { Request, Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { AppError } from '../middleware/error.middleware';
import { authService } from '../services/auth.service';

export const authController = {
  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { fullName, email, password, organization, role } = req.body;
      if (!fullName || !email || !password) {
        throw new AppError('fullName, email, and password are required.', 400);
      }
      if (String(password).length < 8) {
        throw new AppError('Password must be at least 8 characters long.', 400);
      }

      const data = await authService.register({
        fullName,
        email,
        password,
        organization,
        role,
      });

      res.status(201).json({
        success: true,
        message: 'Analyst account registered successfully.',
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        throw new AppError('Email and password are required.', 400);
      }

      const data = await authService.login(email, password);
      res.json({
        success: true,
        message: 'Authenticated successfully.',
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  async me(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Unauthorized', 401);
      }
      const user = await authService.getProfile(req.user.userId);
      res.json({ success: true, data: user });
    } catch (error) {
      next(error);
    }
  },

  async updateProfile(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Unauthorized', 401);
      }
      const { fullName, organization } = req.body;
      const user = await authService.updateProfile(req.user.userId, {
        fullName,
        organization,
      });
      res.json({
        success: true,
        message: 'Profile updated.',
        data: user,
      });
    } catch (error) {
      next(error);
    }
  },
};
