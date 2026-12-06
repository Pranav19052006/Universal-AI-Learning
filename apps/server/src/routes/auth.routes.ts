import { Router } from 'express';
import {
  forgotPasswordController,
  loginController,
  logoutController,
  refreshController,
  registerController,
  resendEmailVerificationController,
  resetPasswordController,
  sendOtpController,
  verifyEmailController,
  verifyOtpController,
} from '../controllers/auth.controller';
import { csrfCookieGuard, optionalAuth } from '../middleware/auth';
import { authRateLimiter, otpRateLimiter } from '../middleware/security';
import { validateRequest } from '../middleware/validate';
import {
  forgotPasswordSchema,
  loginSchema,
  logoutSchema,
  refreshSchema,
  registerSchema,
  resendEmailSchema,
  resetPasswordSchema,
  sendOtpSchema,
  verifyEmailSchema,
  verifyOtpSchema,
} from '../validators/auth.validator';

export const authRouter = Router();

authRouter.post(
  '/register',
  authRateLimiter,
  validateRequest({ body: registerSchema }),
  registerController,
);

authRouter.post(
  '/login',
  authRateLimiter,
  validateRequest({ body: loginSchema }),
  loginController,
);

authRouter.post(
  '/refresh',
  authRateLimiter,
  csrfCookieGuard,
  validateRequest({ body: refreshSchema }),
  refreshController,
);

authRouter.post(
  '/logout',
  optionalAuth,
  csrfCookieGuard,
  validateRequest({ body: logoutSchema }),
  logoutController,
);

authRouter.post(
  '/verify-email',
  otpRateLimiter,
  validateRequest({ body: verifyEmailSchema }),
  verifyEmailController,
);

authRouter.post(
  '/resend-email-verification',
  otpRateLimiter,
  optionalAuth,
  validateRequest({ body: resendEmailSchema }),
  resendEmailVerificationController,
);

authRouter.post(
  '/send-otp',
  otpRateLimiter,
  optionalAuth,
  validateRequest({ body: sendOtpSchema }),
  sendOtpController,
);

authRouter.post(
  '/verify-otp',
  otpRateLimiter,
  optionalAuth,
  validateRequest({ body: verifyOtpSchema }),
  verifyOtpController,
);

authRouter.post(
  '/forgot-password',
  authRateLimiter,
  validateRequest({ body: forgotPasswordSchema }),
  forgotPasswordController,
);

authRouter.post(
  '/reset-password',
  authRateLimiter,
  validateRequest({ body: resetPasswordSchema }),
  resetPasswordController,
);
