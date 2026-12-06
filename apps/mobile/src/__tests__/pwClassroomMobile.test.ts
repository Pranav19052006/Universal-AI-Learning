import { describe, expect, it, vi } from 'vitest';
import {
  formatMobileTimerHms,
  isOfficialPwLectureUrl,
  isValidExternalHttpsUrl,
  launchAuthorizedMobileLecture,
} from '../lib/pwClassroomLauncher';

describe('Android PW Batch Classroom Launcher & Study Timer Utilities', () => {
  it('validates official Physics Wallah HTTPS domains and rejects unsafe or credential-like URLs', () => {
    expect(
      isOfficialPwLectureUrl(
        'https://www.pw.live/study/batches/yakeen-neet-2026/lecture-01',
      ),
    ).toBe(true);
    expect(isOfficialPwLectureUrl('https://pw.live/study-v2')).toBe(true);
    expect(
      isOfficialPwLectureUrl('http://www.pw.live/study/batches/insecure'),
    ).toBe(false);
    expect(
      isOfficialPwLectureUrl('https://phishing-pw-login.example.com/auth'),
    ).toBe(false);
    expect(isValidExternalHttpsUrl('javascript:alert(1)')).toBe(false);
  });

  it('launches authorized PW lecture in native Android app/browser without storing tokens', async () => {
    const openURL = vi.fn(async () => {});
    const canOpenURL = vi.fn(async () => true);

    const pwResult = await launchAuthorizedMobileLecture(
      'https://www.pw.live/study/batches/lakshya-neet/electrostatics-01',
      { canOpenURL, openURL },
    );
    expect(pwResult.opened).toBe(true);
    expect(pwResult.mode).toBe('PW_EXTERNAL_APP_OR_BROWSER');
    expect(openURL).toHaveBeenCalledWith(
      'https://www.pw.live/study/batches/lakshya-neet/electrostatics-01',
    );

    const ytResult = await launchAuthorizedMobileLecture(
      'https://www.youtube.com/watch?v=ZK3O402wf1c',
      { canOpenURL, openURL },
    );
    expect(ytResult.opened).toBe(true);
    expect(ytResult.mode).toBe('YOUTUBE_EXTERNAL');

    const badResult = await launchAuthorizedMobileLecture(
      'http://insecure.example.com/pw',
      { canOpenURL, openURL },
    );
    expect(badResult.opened).toBe(false);
    expect(badResult.mode).toBe('REJECTED');
  });

  it('formats Smart Study Timer durations in HH:MM:SS cleanly', () => {
    expect(formatMobileTimerHms(0)).toBe('00:00:00');
    expect(formatMobileTimerHms(65)).toBe('00:01:05');
    expect(formatMobileTimerHms(5400)).toBe('01:30:00');
  });
});
