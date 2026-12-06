import type {
  BatchLinkItemType,
  PWConnectorStatusDTO,
  PWUrlValidationResultDTO,
} from '@universal-ai-learning/shared';
import { AppError } from '../../utils/AppError';
import { validateExternalLearningUrl } from '../../utils/storageSecurity';

export const PW_ALLOWED_DOMAINS = [
  'pw.live',
  'www.pw.live',
  'physicswallah.live',
  'pwskills.com',
  'physicswallah.com',
] as const;

/**
 * Abstract connector interface reserved exclusively for a future officially
 * authorized Physics Wallah partner API (OAuth 2.0 / partner agreement).
 */
export interface OfficialPWConnector {
  getStatus(): PWConnectorStatusDTO;
  validateBatchUrl(rawUrl: string): PWUrlValidationResultDTO;
  syncEnrolledBatches(userId: string): Promise<never>;
  syncBatchResources(userId: string, batchId: string): Promise<never>;
}

export function isPhysicsWallahDomain(hostname: string): boolean {
  const host = hostname.toLowerCase().trim();
  return (
    host === 'pw.live' ||
    host.endsWith('.pw.live') ||
    host === 'physicswallah.live' ||
    host.endsWith('.physicswallah.live') ||
    host === 'pwskills.com' ||
    host.endsWith('.pwskills.com') ||
    host === 'physicswallah.com' ||
    host.endsWith('.physicswallah.com')
  );
}

function inferPwResourceKind(pathname: string): BatchLinkItemType | 'BATCH_HOME' {
  const path = pathname.toLowerCase();
  if (path.includes('dpp')) return 'DPP';
  if (path.includes('test') || path.includes('quiz') || path.includes('exam')) {
    return 'TEST';
  }
  if (path.includes('note') || path.includes('pdf') || path.includes('sheet')) {
    return 'NOTE';
  }
  if (path.includes('lecture') || path.includes('video') || path.includes('class')) {
    return 'LECTURE';
  }
  return 'BATCH_HOME';
}

function inferBatchSlugTitle(pathname: string): string | null {
  const segments = pathname
    .split('/')
    .map((s) => s.trim())
    .filter((s) => s.length >= 3 && !/^[0-9a-f]{12,}$/i.test(s));

  const candidate = segments[segments.length - 1];
  if (!candidate || ['study', 'batches', 'batch', 'watch', 'home'].includes(candidate.toLowerCase())) {
    return null;
  }

  const cleaned = decodeURIComponent(candidate)
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length < 3) return null;
  return cleaned
    .split(' ')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ')
    .slice(0, 120);
}

export class CompliancePWConnector implements OfficialPWConnector {
  getStatus(): PWConnectorStatusDTO {
    return {
      platformCode: 'PHYSICS_WALLAH',
      platformName: 'Physics Wallah (PW)',
      officialApiAvailable: false,
      directSyncEnabled: false,
      allowedDomains: [...PW_ALLOWED_DOMAINS],
      compliancePolicy: [
        'Does NOT ask for, collect, or store Physics Wallah passwords, OTPs, cookies, or bearer tokens.',
        'Does NOT reverse-engineer internal private PW endpoints or scrape paid batch content.',
        'Does NOT bypass subscription gates, login flows, or DRM lecture streams.',
        'Direct API synchronization stays disabled until Physics Wallah grants official partner API authorization.',
      ],
      requirementsForOfficialAccess: [
        'Formal written partnership / B2B integration agreement with Physics Wallah (PW).',
        'Official OAuth 2.0 client credentials and scoped student consent grant.',
        'Published official PW partner API base URL, versioned endpoints, and rate-limit SLAs.',
        'Explicit content licensing terms allowing enrolled metadata / PDF sync inside third-party study tools.',
      ],
      supportedFallbackModes: [
        'Verified PW Batch & Lecture URL Linking (opens directly on official PW website/app)',
        'Manual Batch / Subject / Chapter / DPP / Test Organization',
        'Authorised Student File Import (PW PDF Notes, DPP PDFs, TXT, DOCX, Permitted Transcripts, Personal Notes)',
        'Full Gemini AI Processing (Short Notes, Detailed Notes, Mind Maps, Flashcards, MCQs, Practice Tests, Revision Sheets, Doubt Explanations)',
      ],
    };
  }

  validateBatchUrl(rawUrl: string): PWUrlValidationResultDTO {
    const parsed = validateExternalLearningUrl(rawUrl);
    const domain = parsed.hostname.toLowerCase();
    const isPw = isPhysicsWallahDomain(domain);
    const suggestedResourceKind = inferPwResourceKind(parsed.pathname);
    const suggestedBatchName = isPw ? inferBatchSlugTitle(parsed.pathname) : null;

    if (!isPw) {
      return {
        valid: false,
        isPwDomain: false,
        normalizedUrl: parsed.toString(),
        domain,
        suggestedResourceKind,
        suggestedBatchName: null,
        requiresStudentAuthOnExternalSite: false,
        officialApiAvailable: false,
        message: `Domain "${domain}" is not an official Physics Wallah domain (${PW_ALLOWED_DOMAINS.join(', ')}). Use a valid PW batch or lecture URL.`,
      };
    }

    return {
      valid: true,
      isPwDomain: true,
      normalizedUrl: parsed.toString(),
      domain,
      suggestedResourceKind,
      suggestedBatchName,
      requiresStudentAuthOnExternalSite: true,
      officialApiAvailable: false,
      message:
        'Verified official Physics Wallah domain. You can save this batch URL, organize subjects/chapters/DPPs, open PW externally, and import your authorized PDFs, DPP sheets, transcripts, or personal notes.',
    };
  }

  async syncEnrolledBatches(_userId: string): Promise<never> {
    throw new AppError(
      503,
      'PW_OFFICIAL_API_NOT_AUTHORIZED',
      'Direct Physics Wallah API synchronization is disabled because Physics Wallah does not expose an authorized public or partner API. Use PW Batch URL linking and authorized file/note imports instead.',
    );
  }

  async syncBatchResources(_userId: string, _batchId: string): Promise<never> {
    throw new AppError(
      503,
      'PW_OFFICIAL_API_NOT_AUTHORIZED',
      'Direct PW resource sync is disabled until official PW partner API access is authorized. Upload authorized PW PDF notes, DPP PDFs, transcripts, or personal notes directly.',
    );
  }
}

export const physicsWallahConnector: OfficialPWConnector =
  new CompliancePWConnector();
