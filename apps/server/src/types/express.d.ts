import type { UserRole } from '@universal-ai-learning/shared';

export interface AuthenticatedRequestContext {
  userId: string;
  role: UserRole;
  emailVerified: boolean;
  mobileVerified: boolean;
}

declare global {
  namespace Express {
    export interface Request {
      requestId?: string;
      auth?: AuthenticatedRequestContext;
    }
  }
}
