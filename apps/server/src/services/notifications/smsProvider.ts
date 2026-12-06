import { env } from '../../config/env';
import { logger } from '../../config/logger';

export interface SmsSendResult {
  delivered: boolean;
  mode: 'provider' | 'dev_console_only';
  devOtpPreview?: string;
}

export interface SmsProvider {
  sendOtp(mobileE164: string, otp: string): Promise<SmsSendResult>;
}

class DevConsoleSmsProvider implements SmsProvider {
  async sendOtp(mobileE164: string, otp: string): Promise<SmsSendResult> {
    if (!env.isProduction && !env.isTest) {
      logger.warn(
        { mobileE164, mode: 'dev_console_only' },
        '[NON-PRODUCTION SMS ADAPTER] SMS provider not configured; real SMS NOT sent.',
      );
    }
    return {
      delivered: false,
      mode: 'dev_console_only',
      devOtpPreview: !env.isProduction ? otp : undefined,
    };
  }
}

class ConfiguredSmsProvider implements SmsProvider {
  async sendOtp(_mobileE164: string, _otp: string): Promise<SmsSendResult> {
    // External HTTP SDK integration (Twilio / MSG91) plugs in here when provider credentials are configured.
    throw new Error(
      `SMS provider "${env.sms.provider}" adapter is awaiting vendor SDK credentials.`,
    );
  }
}

function createSmsProvider(): SmsProvider {
  if (env.sms.provider !== 'disabled' && env.sms.apiKey) {
    return new ConfiguredSmsProvider();
  }
  return new DevConsoleSmsProvider();
}

export const smsProvider: SmsProvider = createSmsProvider();
