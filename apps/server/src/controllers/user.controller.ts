import type { NextFunction, Request, Response } from 'express';
import { userService } from '../services/user.service';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';

function extractMeta(req: Request) {
  return {
    ipAddress: req.ip,
    userAgent: req.header('User-Agent'),
  };
}

export async function getMeController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
    }
    const result = await userService.getMe(req.auth.userId);
    sendSuccess(req, res, result, 200);
  } catch (error) {
    next(error);
  }
}

export async function updateMeController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
    }
    const result = await userService.updateMe(
      req.auth.userId,
      req.body,
      extractMeta(req),
    );
    sendSuccess(req, res, result, 200);
  } catch (error) {
    next(error);
  }
}

export async function uploadProfileImageController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
    }
    const result = await userService.uploadProfileImage(
      req.auth.userId,
      req.file,
      extractMeta(req),
    );
    sendSuccess(req, res, result, 200);
  } catch (error) {
    next(error);
  }
}

export async function changePasswordController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
    }
    const result = await userService.changePassword(
      req.auth.userId,
      req.body,
      extractMeta(req),
    );
    sendSuccess(req, res, result, 200);
  } catch (error) {
    next(error);
  }
}

export async function getSettingsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
    }
    const result = await userService.getSettings(req.auth.userId);
    sendSuccess(req, res, result, 200);
  } catch (error) {
    next(error);
  }
}

export async function updateSettingsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
    }
    const result = await userService.updateSettings(req.auth.userId, req.body);
    sendSuccess(req, res, result, 200);
  } catch (error) {
    next(error);
  }
}

export async function getDashboardController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
    }
    const result = await userService.getDashboard(req.auth.userId);
    sendSuccess(req, res, result, 200);
  } catch (error) {
    next(error);
  }
}

export async function getNotificationsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
    }
    const result = await userService.getNotifications(req.auth.userId);
    sendSuccess(req, res, result, 200);
  } catch (error) {
    next(error);
  }
}

export async function rbacScopeCheckController(
  req: Request,
  res: Response,
): Promise<void> {
  sendSuccess(
    req,
    res,
    {
      authorized: true,
      userId: req.auth?.userId,
      role: req.auth?.role,
    },
    200,
  );
}
