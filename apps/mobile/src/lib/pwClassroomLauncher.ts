export const PW_ALLOWED_HOSTS = [
  'pw.live',
  'physicswallah.live',
  'pwskills.com',
  'physicswallah.com',
] as const;

export function isValidExternalHttpsUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isOfficialPwLectureUrl(rawUrl: string | null | undefined): boolean {
  if (!isValidExternalHttpsUrl(rawUrl)) return false;
  try {
    const host = new URL(rawUrl!.trim()).hostname.toLowerCase();
    return PW_ALLOWED_HOSTS.some(
      (allowed) => host === allowed || host.endsWith(`.${allowed}`),
    );
  } catch {
    return false;
  }
}

export function formatMobileTimerHms(totalSeconds: number): string {
  const safe = Math.max(
    0,
    Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0),
  );
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

export interface AuthorizedLaunchResult {
  opened: boolean;
  mode: 'PW_EXTERNAL_APP_OR_BROWSER' | 'YOUTUBE_EXTERNAL' | 'REJECTED';
  message: string;
}

/**
 * Opens an authorized PW or YouTube lecture in Android's native Chrome / App
 * handler so first-party PW login sessions and Widevine L1/L3 DRM remain
 * isolated from UNIVERSAL AI LEARNING (zero passwords, cookies, or tokens collected).
 */
export async function launchAuthorizedMobileLecture(
  rawUrl: string | null | undefined,
  opener: {
    canOpenURL?: (url: string) => Promise<boolean>;
    openURL: (url: string) => Promise<void>;
  },
): Promise<AuthorizedLaunchResult> {
  if (!isValidExternalHttpsUrl(rawUrl)) {
    return {
      opened: false,
      mode: 'REJECTED',
      message: 'Valid HTTPS lecture URL required.',
    };
  }

  const trimmed = rawUrl!.trim();
  const isPw = isOfficialPwLectureUrl(trimmed);

  try {
    if (opener.canOpenURL) {
      const supported = await opener.canOpenURL(trimmed);
      if (!supported) {
        return {
          opened: false,
          mode: 'REJECTED',
          message: 'No compatible browser or app handler found on this device.',
        };
      }
    }
    await opener.openURL(trimmed);
    return {
      opened: true,
      mode: isPw ? 'PW_EXTERNAL_APP_OR_BROWSER' : 'YOUTUBE_EXTERNAL',
      message: isPw
        ? 'Opened in your authenticated PW app or Android browser. Study Timer and AI tools remain active here.'
        : 'Opened lecture video in Android browser / YouTube player.',
    };
  } catch (err) {
    return {
      opened: false,
      mode: 'REJECTED',
      message:
        err instanceof Error
          ? err.message
          : 'Unable to launch lecture URL on device.',
    };
  }
}
