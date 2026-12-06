import nodemailer from 'nodemailer';
import { env } from '../../config/env';
import { logger } from '../../config/logger';

export type NotificationEmailTemplateKey =
  | 'STUDY_REMINDER'
  | 'REVISION_REMINDER'
  | 'EXAM_ALERT'
  | 'WEEKLY_REPORT'
  | 'SECURITY_ALERT'
  | 'GENERAL_NOTIFICATION';

export interface NotificationEmailPayload {
  to: string;
  fullName: string;
  templateKey: NotificationEmailTemplateKey;
  title: string;
  body: string;
  actionUrl?: string;
  summaryLines?: string[];
}

export interface EmailSendResult {
  delivered: boolean;
  mode: 'smtp' | 'dev_console_only';
  messageId?: string;
  error?: string;
  devTokenPreview?: string;
}

export interface EmailProvider {
  sendVerificationEmail(
    to: string,
    fullName: string,
    token: string,
  ): Promise<EmailSendResult>;
  sendPasswordResetEmail(
    to: string,
    fullName: string,
    token: string,
  ): Promise<EmailSendResult>;
  sendNotificationEmail(
    payload: NotificationEmailPayload,
  ): Promise<EmailSendResult>;
}

function renderNotificationEmail(payload: NotificationEmailPayload): {
  subject: string;
  text: string;
  html: string;
} {
  const link = payload.actionUrl
    ? payload.actionUrl.startsWith('http')
      ? payload.actionUrl
      : `${env.webAppUrl}${payload.actionUrl.startsWith('/') ? '' : '/'}${payload.actionUrl}`
    : `${env.webAppUrl}/notifications`;

  const bulletsText = payload.summaryLines?.length
    ? `\n\nHighlights:\n${payload.summaryLines.map((l) => `- ${l}`).join('\n')}`
    : '';
  const bulletsHtml = payload.summaryLines?.length
    ? `<ul>${payload.summaryLines.map((l) => `<li>${l.replace(/</g, '&lt;')}</li>`).join('')}</ul>`
    : '';

  const text = `Hello ${payload.fullName},\n\n${payload.title}\n\n${payload.body}${bulletsText}\n\nOpen in UNIVERSAL AI LEARNING: ${link}\n\nPowered by VIDYA x VIGYAN`;
  const html = `
    <div style="font-family:Segoe UI,Arial,sans-serif;background:#071B45;color:#FFFFFF;padding:24px;border-radius:12px;">
      <div style="font-size:12px;letter-spacing:0.14em;color:#C5D7FF;margin-bottom:8px;">UNIVERSAL AI LEARNING · VIDYA × VIGYAN</div>
      <h2 style="margin:0 0 12px;color:#FFFFFF;">${payload.title.replace(/</g, '&lt;')}</h2>
      <p style="color:#E2ECFF;line-height:1.5;">Hello ${payload.fullName.replace(/</g, '&lt;')},</p>
      <p style="color:#E2ECFF;line-height:1.5;">${payload.body.replace(/</g, '&lt;')}</p>
      ${bulletsHtml}
      <p style="margin-top:20px;">
        <a href="${link}" style="background:#3B82F6;color:#FFFFFF;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600;">Open Workspace</a>
      </p>
    </div>
  `;
  return {
    subject: `[UNIVERSAL AI LEARNING] ${payload.title}`,
    text,
    html,
  };
}

class SmtpEmailProvider implements EmailProvider {
  private readonly transporter = nodemailer.createTransport({
    host: env.email.host,
    port: env.email.port,
    secure: env.email.port === 465,
    auth:
      env.email.user && env.email.pass
        ? { user: env.email.user, pass: env.email.pass }
        : undefined,
  });

  async sendVerificationEmail(
    to: string,
    fullName: string,
    token: string,
  ): Promise<EmailSendResult> {
    const verifyUrl = `${env.webAppUrl}/verify-email?token=${encodeURIComponent(token)}`;
    await this.transporter.sendMail({
      from: env.email.from,
      to,
      subject: 'Verify your UNIVERSAL AI LEARNING email address',
      text: `Hello ${fullName},\n\nVerify your email by opening: ${verifyUrl}\n\nThis link expires in 24 hours.`,
    });
    return { delivered: true, mode: 'smtp' };
  }

  async sendPasswordResetEmail(
    to: string,
    fullName: string,
    token: string,
  ): Promise<EmailSendResult> {
    const resetUrl = `${env.webAppUrl}/reset-password?token=${encodeURIComponent(token)}`;
    await this.transporter.sendMail({
      from: env.email.from,
      to,
      subject: 'Reset your UNIVERSAL AI LEARNING password',
      text: `Hello ${fullName},\n\nReset your password by opening: ${resetUrl}\n\nThis link expires in 30 minutes.`,
    });
    return { delivered: true, mode: 'smtp' };
  }

  async sendNotificationEmail(
    payload: NotificationEmailPayload,
  ): Promise<EmailSendResult> {
    const rendered = renderNotificationEmail(payload);
    try {
      const info = await this.transporter.sendMail({
        from: env.email.from,
        to: payload.to,
        subject: rendered.subject,
        text: rendered.text,
        html: rendered.html,
      });
      return {
        delivered: true,
        mode: 'smtp',
        messageId: info.messageId,
      };
    } catch (err) {
      return {
        delivered: false,
        mode: 'smtp',
        error: err instanceof Error ? err.message : 'SMTP delivery failed',
      };
    }
  }
}

class DevConsoleEmailProvider implements EmailProvider {
  async sendVerificationEmail(
    to: string,
    _fullName: string,
    token: string,
  ): Promise<EmailSendResult> {
    if (!env.isProduction && !env.isTest) {
      logger.warn(
        { to, mode: 'dev_console_only' },
        '[NON-PRODUCTION EMAIL ADAPTER] SMTP not configured; real email NOT sent.',
      );
    }
    return {
      delivered: false,
      mode: 'dev_console_only',
      devTokenPreview: !env.isProduction ? token : undefined,
    };
  }

  async sendPasswordResetEmail(
    to: string,
    _fullName: string,
    token: string,
  ): Promise<EmailSendResult> {
    if (!env.isProduction && !env.isTest) {
      logger.warn(
        { to, mode: 'dev_console_only' },
        '[NON-PRODUCTION EMAIL ADAPTER] SMTP not configured; password reset email NOT sent.',
      );
    }
    return {
      delivered: false,
      mode: 'dev_console_only',
      devTokenPreview: !env.isProduction ? token : undefined,
    };
  }

  async sendNotificationEmail(
    payload: NotificationEmailPayload,
  ): Promise<EmailSendResult> {
    if (!env.isProduction && !env.isTest) {
      logger.warn(
        { to: payload.to, templateKey: payload.templateKey, mode: 'dev_console_only' },
        '[NON-PRODUCTION EMAIL ADAPTER] SMTP not configured; notification email NOT sent.',
      );
    }
    return {
      delivered: false,
      mode: 'dev_console_only',
      error: 'SMTP email provider is not configured (EMAIL_HOST/SMTP_HOST missing).',
    };
  }
}

function createEmailProvider(): EmailProvider {
  if (env.email.host && env.email.user && env.email.pass) {
    return new SmtpEmailProvider();
  }
  return new DevConsoleEmailProvider();
}

export const emailProvider: EmailProvider = createEmailProvider();
