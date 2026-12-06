import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { UserRole } from '@universal-ai-learning/shared';
import { env } from '../config/env';

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  jti: string;
  type: 'access';
}

function applyPepper(password: string): string {
  if (!env.passwordPepper) {
    return password;
  }
  return crypto
    .createHmac('sha256', env.passwordPepper)
    .update(password)
    .digest('hex');
}

export async function hashPassword(password: string): Promise<string> {
  const prepared = applyPepper(password);
  return bcrypt.hash(prepared, env.bcryptCost);
}

export async function verifyPassword(
  password: string,
  hash: string,
): Promise<boolean> {
  const prepared = applyPepper(password);
  return bcrypt.compare(prepared, hash);
}

export function generateOpaqueToken(byteLength = 32): string {
  return crypto.randomBytes(byteLength).toString('hex');
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function generateNumericOtp(digits = 6): string {
  const min = 10 ** (digits - 1);
  const max = 10 ** digits;
  return String(crypto.randomInt(min, max));
}

export function parseDurationToSeconds(duration: string): number {
  const match = /^(\d+)([smhd])$/.exec(duration.trim());
  if (!match) {
    return 900; // 15 minutes safe fallback
  }
  const value = Number(match[1]);
  const unit = match[2];
  switch (unit) {
    case 's':
      return value;
    case 'm':
      return value * 60;
    case 'h':
      return value * 3600;
    case 'd':
      return value * 86400;
    default:
      return 900;
  }
}

export function signAccessToken(userId: string, role: UserRole): {
  token: string;
  expiresInSeconds: number;
} {
  const expiresInSeconds = parseDurationToSeconds(env.jwtAccessExpiresIn);
  const payload: AccessTokenPayload = {
    sub: userId,
    role,
    jti: crypto.randomUUID(),
    type: 'access',
  };
  const token = jwt.sign(payload, env.jwtAccessSecret, {
    expiresIn: expiresInSeconds,
    issuer: 'universal-ai-learning',
    audience: 'universal-ai-learning-clients',
  });
  return { token, expiresInSeconds };
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.jwtAccessSecret, {
    issuer: 'universal-ai-learning',
    audience: 'universal-ai-learning-clients',
  });
  if (
    !decoded ||
    typeof decoded !== 'object' ||
    decoded.type !== 'access' ||
    typeof decoded.sub !== 'string' ||
    typeof decoded.role !== 'string'
  ) {
    throw new Error('Invalid access token payload');
  }
  return decoded as AccessTokenPayload;
}
