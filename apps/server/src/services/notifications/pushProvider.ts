import crypto from 'node:crypto';
import type { PushConfigurationStatusDTO } from '@universal-ai-learning/shared';
import { env } from '../../config/env';

export interface PushSendResult {
  delivered: boolean;
  status: 'SENT' | 'FAILED' | 'NOT_CONFIGURED';
  providerName: 'fcm_http_v1' | 'unconfigured';
  messageId?: string;
  invalidToken?: boolean;
  error?: string;
}

interface CachedAccessToken {
  token: string;
  expiresAtMs: number;
}

let cachedFcmToken: CachedAccessToken | null = null;
let schedulerRunning = false;

export function setReminderSchedulerActive(active: boolean): void {
  schedulerRunning = active;
}

export function getPushConfigurationStatus(): PushConfigurationStatusDTO {
  const missingEnvKeys: string[] = [];
  if (!env.firebase.projectId) missingEnvKeys.push('FIREBASE_PROJECT_ID');
  if (!env.firebase.clientEmail) missingEnvKeys.push('FIREBASE_CLIENT_EMAIL');
  if (!env.firebase.privateKey) missingEnvKeys.push('FIREBASE_PRIVATE_KEY');

  const firebaseConfigured = missingEnvKeys.length === 0;
  const emailConfigured = Boolean(
    env.email.host && env.email.user && env.email.pass,
  );

  return {
    firebaseConfigured,
    providerMode: firebaseConfigured ? 'fcm_http_v1' : 'unconfigured',
    missingEnvKeys,
    emailConfigured,
    emailProviderMode: emailConfigured ? 'smtp' : 'dev_console_only',
    schedulerActive: schedulerRunning,
  };
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function getGoogleAccessToken(
  clientEmail: string,
  privateKey: string,
): Promise<string> {
  const nowMs = Date.now();
  if (cachedFcmToken && cachedFcmToken.expiresAtMs - 60_000 > nowMs) {
    return cachedFcmToken.token;
  }

  const iat = Math.floor(nowMs / 1000);
  const exp = iat + 3600;
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: clientEmail,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: 'https://oauth2.googleapis.com/token',
      iat,
      exp,
    }),
  );

  const unsignedJwt = `${header}.${claim}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsignedJwt);
  const signature = base64UrlEncode(signer.sign(privateKey));
  const assertion = `${unsignedJwt}.${signature}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }).toString(),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    throw new Error(`Google OAuth2 token exchange failed (${tokenRes.status}): ${errText}`);
  }

  const tokenJson = (await tokenRes.json()) as {
    access_token?: string;
    expires_in?: number;
  };
  if (!tokenJson.access_token) {
    throw new Error('Google OAuth2 response did not contain access_token');
  }

  cachedFcmToken = {
    token: tokenJson.access_token,
    expiresAtMs: nowMs + (tokenJson.expires_in ?? 3600) * 1000,
  };
  return cachedFcmToken.token;
}

export interface PushProvider {
  sendToDevice(params: {
    deviceToken: string;
    platform: 'ANDROID' | 'WEB';
    title: string;
    body: string;
    deepLink?: string | null;
    data?: Record<string, string>;
  }): Promise<PushSendResult>;
}

class FcmPushProvider implements PushProvider {
  async sendToDevice(params: {
    deviceToken: string;
    platform: 'ANDROID' | 'WEB';
    title: string;
    body: string;
    deepLink?: string | null;
    data?: Record<string, string>;
  }): Promise<PushSendResult> {
    const { projectId, clientEmail, privateKey } = env.firebase;
    if (!projectId || !clientEmail || !privateKey) {
      return {
        delivered: false,
        status: 'NOT_CONFIGURED',
        providerName: 'unconfigured',
        error:
          'Firebase Cloud Messaging credentials (FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY) are not configured.',
      };
    }

    try {
      const accessToken = await getGoogleAccessToken(clientEmail, privateKey);
      const deepLinkUrl = params.deepLink
        ? `${env.webAppUrl}${params.deepLink.startsWith('/') ? '' : '/'}${params.deepLink}`
        : env.webAppUrl;

      const fcmRes = await fetch(
        `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/messages:send`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: {
              token: params.deviceToken,
              notification: {
                title: params.title,
                body: params.body,
              },
              data: {
                deepLink: params.deepLink ?? '/notifications',
                ...(params.data ?? {}),
              },
              ...(params.platform === 'ANDROID'
                ? {
                    android: {
                      priority: 'HIGH',
                      notification: {
                        channel_id: 'ual_default',
                      },
                    },
                  }
                : {
                    webpush: {
                      fcm_options: {
                        link: deepLinkUrl,
                      },
                    },
                  }),
            },
          }),
        },
      );

      if (!fcmRes.ok) {
        const text = await fcmRes.text();
        const isInvalid =
          text.includes('UNREGISTERED') ||
          text.includes('INVALID_ARGUMENT') ||
          fcmRes.status === 404;
        return {
          delivered: false,
          status: 'FAILED',
          providerName: 'fcm_http_v1',
          invalidToken: isInvalid,
          error: `FCM delivery error (${fcmRes.status}): ${text.slice(0, 240)}`,
        };
      }

      const okJson = (await fcmRes.json()) as { name?: string };
      return {
        delivered: true,
        status: 'SENT',
        providerName: 'fcm_http_v1',
        messageId: okJson.name,
      };
    } catch (err) {
      return {
        delivered: false,
        status: 'FAILED',
        providerName: 'fcm_http_v1',
        error: err instanceof Error ? err.message : 'Push delivery failed',
      };
    }
  }
}

export const pushProvider: PushProvider = new FcmPushProvider();
