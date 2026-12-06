import { ResourceType } from '@prisma/client';
import type {
  LectureAccessState,
  PlatformCode,
  PlatformDetectionResultDTO,
  TranscriptAvailabilityStatus,
  TranscriptSegmentDTO,
} from '@universal-ai-learning/shared';
import { validateExternalLearningUrl } from '../../utils/storageSecurity';

export interface ExternalResourceInspection {
  resourceType: ResourceType;
  normalizedUrl: string;
  domain: string;
  platformCode: PlatformCode;
  platformName: string;
  lectureType: 'VIDEO' | 'SHORTS' | 'PLAYLIST' | 'BATCH_LECTURE' | 'WEB_RESOURCE';
  integrationMode:
    | 'YOUTUBE_PUBLIC'
    | 'OFFICIAL_API'
    | 'PUBLIC_HTML'
    | 'MANUAL_FALLBACK'
    | 'RESTRICTED';
  officialApiAvailable: boolean;
  requiresAuth: boolean;
  accessState: LectureAccessState;
  suggestedTitle: string;
  description: string | null;
  channelName: string | null;
  videoId: string | null;
  playlistId: string | null;
  thumbnailUrl: string | null;
  transcriptText: string | null;
  transcriptSegments: TranscriptSegmentDTO[];
  transcriptStatus: TranscriptAvailabilityStatus;
  transcriptMessage: string;
  metadata: Record<string, unknown>;
}

const KNOWN_COACHING_PLATFORMS: Array<{
  match: RegExp;
  platformName: string;
  officialApiAvailable: boolean;
  defaultRequiresAuth: boolean;
}> = [
  { match: /(^|\.)(pw\.live|physicswallah\.live|pwskills\.com)$/i, platformName: 'Physics Wallah (PW)', officialApiAvailable: false, defaultRequiresAuth: true },
  { match: /(^|\.)(allen\.ac\.in|allenplus\.com|allen\.in)$/i, platformName: 'ALLEN Digital', officialApiAvailable: false, defaultRequiresAuth: true },
  { match: /(^|\.)(unacademy\.com)$/i, platformName: 'Unacademy', officialApiAvailable: false, defaultRequiresAuth: true },
  { match: /(^|\.)(vedantu\.com)$/i, platformName: 'Vedantu', officialApiAvailable: false, defaultRequiresAuth: true },
  { match: /(^|\.)(byjus\.com|aakash\.ac\.in)$/i, platformName: 'BYJUS / Aakash', officialApiAvailable: false, defaultRequiresAuth: true },
  { match: /(^|\.)(coursera\.org)$/i, platformName: 'Coursera', officialApiAvailable: false, defaultRequiresAuth: true },
  { match: /(^|\.)(udemy\.com)$/i, platformName: 'Udemy', officialApiAvailable: false, defaultRequiresAuth: true },
  { match: /(^|\.)(nptel\.ac\.in|swayam\.gov\.in)$/i, platformName: 'NPTEL / SWAYAM', officialApiAvailable: false, defaultRequiresAuth: false },
  { match: /(^|\.)(khanacademy\.org)$/i, platformName: 'Khan Academy', officialApiAvailable: false, defaultRequiresAuth: false },
];

export function extractYouTubeVideoId(url: URL): string | null {
  const host = url.hostname.toLowerCase();
  if (host === 'youtu.be') {
    const id = url.pathname.replace(/^\//, '').split('/')[0];
    return id && /^[a-zA-Z0-9_-]{6,20}$/.test(id) ? id : null;
  }
  if (host === 'youtube.com' || host.endsWith('.youtube.com')) {
    const v = url.searchParams.get('v');
    if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) return v;
    const match = /^\/(shorts|embed|live)\/([a-zA-Z0-9_-]{6,20})/.exec(
      url.pathname,
    );
    if (match) return match[2];
  }
  return null;
}

export function extractYouTubeInfo(url: URL): {
  isYouTube: boolean;
  videoId: string | null;
  playlistId: string | null;
  lectureType: 'VIDEO' | 'SHORTS' | 'PLAYLIST' | null;
} {
  const host = url.hostname.toLowerCase();
  const isYouTube =
    host === 'youtu.be' ||
    host === 'youtube.com' ||
    host.endsWith('.youtube.com');
  if (!isYouTube) {
    return { isYouTube: false, videoId: null, playlistId: null, lectureType: null };
  }

  const videoId = extractYouTubeVideoId(url);
  const playlistIdRaw = url.searchParams.get('list');
  const playlistId =
    playlistIdRaw && /^[a-zA-Z0-9_-]{6,64}$/.test(playlistIdRaw)
      ? playlistIdRaw
      : null;

  if (/^\/shorts\//i.test(url.pathname) && videoId) {
    return { isYouTube: true, videoId, playlistId, lectureType: 'SHORTS' };
  }
  if (/^\/playlist/i.test(url.pathname) || (playlistId && !videoId)) {
    return { isYouTube: true, videoId, playlistId, lectureType: 'PLAYLIST' };
  }
  return { isYouTube: true, videoId, playlistId, lectureType: 'VIDEO' };
}

function formatTimestampLabel(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function parseClockToSeconds(clock: string): number {
  const clean = clock.trim().replace(',', '.').split('.')[0] ?? '0';
  const parts = clean.split(':').map((n) => Number(n));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) return parts[0]! * 3600 + parts[1]! * 60 + parts[2]!;
  if (parts.length === 2) return parts[0]! * 60 + parts[1]!;
  return parts[0] ?? 0;
}

function decodeHtml(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .trim();
}

export function parseTranscriptInput(rawText: string): {
  segments: TranscriptSegmentDTO[];
  formattedText: string;
  wordCount: number;
} {
  const text = rawText.replace(/\r\n/g, '\n').trim();
  if (!text) {
    return { segments: [], formattedText: '', wordCount: 0 };
  }

  const lines = text.split('\n');
  const segments: TranscriptSegmentDTO[] = [];
  const timeRangeRegex =
    /^(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{3})?)\s*-->\s*(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{3})?)/;

  if (text.startsWith('WEBVTT') || lines.some((l) => timeRangeRegex.test(l.trim()))) {
    let currentStart: number | null = null;
    let currentEnd: number | undefined;
    let buffer: string[] = [];

    const flush = () => {
      if (currentStart !== null && buffer.length > 0) {
        const cleaned = buffer.join(' ').replace(/<[^>]+>/g, '').trim();
        if (cleaned) {
          segments.push({
            startSeconds: currentStart,
            endSeconds: currentEnd,
            label: formatTimestampLabel(currentStart),
            text: cleaned,
          });
        }
      }
      buffer = [];
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line === 'WEBVTT' || /^\d+$/.test(line)) {
        if (!line) flush();
        continue;
      }
      const match = timeRangeRegex.exec(line);
      if (match) {
        flush();
        currentStart = parseClockToSeconds(match[1]!);
        currentEnd = parseClockToSeconds(match[2]!);
      } else if (currentStart !== null) {
        buffer.push(line);
      }
    }
    flush();
  }

  if (segments.length === 0) {
    // Support inline timestamps like [02:15] Explanation...
    const inlineTs = /^\[(\d{1,2}:\d{2}(?::\d{2})?)\]\s*(.+)$/;
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      const m = inlineTs.exec(line);
      if (m) {
        const secs = parseClockToSeconds(m[1]!);
        segments.push({
          startSeconds: secs,
          label: formatTimestampLabel(secs),
          text: m[2]!.trim(),
        });
      }
    }
  }

  if (segments.length === 0) {
    // Plain text paragraph segmentation
    const paragraphs = text
      .split(/\n{2,}/)
      .map((p) => p.replace(/\n/g, ' ').trim())
      .filter(Boolean);
    paragraphs.forEach((p, idx) => {
      segments.push({
        startSeconds: idx * 60,
        label: formatTimestampLabel(idx * 60),
        text: p,
      });
    });
  }

  const formattedText = segments
    .map((s) => `[${s.label}] ${s.text}`)
    .join('\n');
  const wordCount = formattedText.split(/\s+/).filter(Boolean).length;

  return { segments, formattedText, wordCount };
}

function parseYouTubeTimedTextXml(xml: string): TranscriptSegmentDTO[] {
  const segments: TranscriptSegmentDTO[] = [];
  const regex = /<text[^>]+start=["']([0-9.]+)["'](?:[^>]+dur=["']([0-9.]+)["'])?[^>]*>([\s\S]*?)<\/text>/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(xml)) !== null) {
    const start = Number(match[1]);
    const dur = match[2] ? Number(match[2]) : undefined;
    const cleaned = decodeHtml(match[3]!.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '));
    if (cleaned && !Number.isNaN(start)) {
      segments.push({
        startSeconds: Math.floor(start),
        endSeconds: dur !== undefined && !Number.isNaN(dur) ? Math.floor(start + dur) : undefined,
        label: formatTimestampLabel(start),
        text: cleaned,
      });
    }
  }
  return segments;
}

async function tryFetchPublicYouTubeCaptions(
  videoId: string,
): Promise<{ segments: TranscriptSegmentDTO[]; text: string; language: string } | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const watchRes = await fetch(
      `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
      {
        signal: controller.signal,
        headers: {
          'User-Agent': 'UniversalAILearning-CaptionReader/1.0',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      },
    );
    clearTimeout(timeout);
    if (!watchRes.ok) return null;

    const html = await watchRes.text();
    // Respect platform access restrictions / consent / anti-bot gates
    if (
      /accounts\.google\.com|Sign in to confirm|unusual traffic|g-recaptcha/i.test(
        html,
      )
    ) {
      return null;
    }

    const match = /"captionTracks":(\[.*?\])/.exec(html);
    if (!match?.[1]) return null;

    const tracks = JSON.parse(match[1]) as Array<{
      baseUrl?: string;
      languageCode?: string;
    }>;
    const preferred =
      tracks.find((t) => t.languageCode?.startsWith('en') && t.baseUrl) ??
      tracks.find((t) => t.languageCode?.startsWith('hi') && t.baseUrl) ??
      tracks.find((t) => Boolean(t.baseUrl));
    if (!preferred?.baseUrl) return null;

    // Validate caption baseUrl before fetching
    const captionUrl = validateExternalLearningUrl(preferred.baseUrl);
    const capRes = await fetch(captionUrl.toString(), {
      headers: { 'User-Agent': 'UniversalAILearning-CaptionReader/1.0' },
    });
    if (!capRes.ok) return null;
    const xml = await capRes.text();
    const segments = parseYouTubeTimedTextXml(xml);
    if (segments.length === 0) return null;

    return {
      segments,
      text: segments.map((s) => `[${s.label}] ${s.text}`).join('\n'),
      language: preferred.languageCode ?? 'en',
    };
  } catch {
    clearTimeout(timeout);
    return null;
  }
}

export async function inspectExternalResourceUrl(
  rawUrl: string,
  explicitType?: 'YOUTUBE_LINK' | 'WEBSITE_LINK',
  importMode?: 'YOUTUBE_LECTURE' | 'COACHING_BATCH',
): Promise<ExternalResourceInspection> {
  const url = validateExternalLearningUrl(rawUrl);
  const yt = extractYouTubeInfo(url);
  const resourceType =
    yt.isYouTube || explicitType === 'YOUTUBE_LINK'
      ? ResourceType.YOUTUBE_LINK
      : ResourceType.WEBSITE_LINK;

  if (resourceType === ResourceType.YOUTUBE_LINK) {
    let title =
      yt.lectureType === 'PLAYLIST'
        ? `YouTube Playlist (${yt.playlistId ?? 'Collection'})`
        : yt.videoId
          ? `YouTube Lecture (${yt.videoId})`
          : 'YouTube Lecture';
    let channelName: string | null = null;
    let thumbnailUrl: string | null = null;
    let accessState: LectureAccessState = 'PUBLIC';
    let transcriptText: string | null = null;
    let transcriptSegments: TranscriptSegmentDTO[] = [];
    let transcriptStatus: TranscriptAvailabilityStatus = 'UNAVAILABLE';
    let transcriptMessage =
      'Captions were not retrieved automatically. Upload lecture audio/video, record audio, or paste an existing transcript below.';

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const oembedRes = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(url.toString())}&format=json`,
        { signal: controller.signal },
      );
      clearTimeout(timeout);

      if (oembedRes.ok) {
        const json = (await oembedRes.json()) as {
          title?: string;
          author_name?: string;
          thumbnail_url?: string;
        };
        if (json.title) title = json.title;
        if (json.author_name) channelName = json.author_name;
        if (json.thumbnail_url) thumbnailUrl = json.thumbnail_url;
      } else if (oembedRes.status === 401 || oembedRes.status === 403) {
        accessState = 'RESTRICTED';
        transcriptStatus = 'RESTRICTED';
        transcriptMessage =
          'Source YouTube video or playlist is private, age/region-restricted, or unlisted. Saved link safely without bypassing restrictions.';
      }
    } catch {
      transcriptMessage =
        'Link saved. Live YouTube metadata/transcript retrieval is unavailable offline or blocked by network restrictions.';
    }

    if (yt.videoId && yt.lectureType !== 'PLAYLIST' && accessState === 'PUBLIC') {
      const captions = await tryFetchPublicYouTubeCaptions(yt.videoId);
      if (captions) {
        transcriptText = captions.text;
        transcriptSegments = captions.segments;
        transcriptStatus = 'RETRIEVED';
        transcriptMessage = `Retrieved ${captions.segments.length} timestamped caption segments (${captions.language}).`;
      }
    } else if (yt.lectureType === 'PLAYLIST') {
      transcriptMessage =
        'YouTube playlist imported. Individual playlist transcripts must be imported per video or uploaded as notes/PDF.';
    }

    return {
      resourceType: ResourceType.YOUTUBE_LINK,
      normalizedUrl: url.toString(),
      domain: url.hostname.toLowerCase(),
      platformCode: 'YOUTUBE',
      platformName: 'YouTube',
      lectureType: yt.lectureType ?? 'VIDEO',
      integrationMode: accessState === 'RESTRICTED' ? 'RESTRICTED' : 'YOUTUBE_PUBLIC',
      officialApiAvailable: false,
      requiresAuth: accessState === 'RESTRICTED',
      accessState,
      suggestedTitle: title,
      description: channelName ? `YouTube Channel: ${channelName}` : null,
      channelName,
      videoId: yt.videoId,
      playlistId: yt.playlistId,
      thumbnailUrl,
      transcriptText,
      transcriptSegments,
      transcriptStatus,
      transcriptMessage,
      metadata: {
        videoId: yt.videoId,
        playlistId: yt.playlistId,
        lectureType: yt.lectureType ?? 'VIDEO',
        channelName,
        authorName: channelName,
        thumbnailUrl,
        transcriptStatus,
        transcriptMessage,
      },
    };
  }

  // Coaching / Batch Platform or Educational Website (strictly never bypass login/DRM/paywall/CAPTCHA)
  const hostname = url.hostname.toLowerCase();
  const matchedPlatform = KNOWN_COACHING_PLATFORMS.find((p) =>
    p.match.test(hostname),
  );
  const isCoaching =
    Boolean(matchedPlatform) ||
    importMode === 'COACHING_BATCH' ||
    /batch|course|lecture|class|lms|academy|edu/i.test(url.toString());

  const platformCode: PlatformCode = isCoaching ? 'COACHING_BATCH' : 'EDUCATIONAL_WEB';
  const platformName = matchedPlatform?.platformName ?? url.hostname;

  let pageTitle = `${platformName} Lecture`;
  let description: string | null = null;
  let accessState: LectureAccessState = matchedPlatform?.defaultRequiresAuth
    ? 'REQUIRES_AUTH'
    : 'PUBLIC';
  let requiresAuth = matchedPlatform?.defaultRequiresAuth ?? false;
  let extractedPublicText: string | null = null;
  let statusNote = requiresAuth
    ? `${platformName} does not provide a public API integration here. If this lecture requires login or paid subscription access, upload your accessible PDF, notes, or transcript file.`
    : `Public link validated for ${platformName}.`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'UniversalAILearning-ResourceValidator/1.0',
      },
    });
    clearTimeout(timeout);

    const finalUrl = res.url || url.toString();
    const redirectedToLogin = /\/(login|signin|sign-in|auth|oauth|subscribe|paywall)/i.test(
      finalUrl,
    );

    if (res.status === 401 || res.status === 402 || res.status === 403 || redirectedToLogin) {
      accessState = 'REQUIRES_AUTH';
      requiresAuth = true;
      statusNote =
        'Authentication, enrollment, or paywall protection detected. Platform restrictions were respected and NOT bypassed. Upload your accessible PDF, transcript, or notes below.';
    } else if (
      res.ok &&
      (res.headers.get('content-type') ?? '').includes('text/html')
    ) {
      const html = (await res.text()).slice(0, 100_000);
      const hasGate =
        /verify you are human|cloudflare|g-recaptcha|hcaptcha|widevine|drm|please log in|sign in to view/i.test(
          html,
        );

      const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
      if (titleMatch?.[1]) {
        pageTitle = decodeHtml(titleMatch[1]).slice(0, 180) || pageTitle;
      }
      const descMatch =
        /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i.exec(
          html,
        );
      if (descMatch?.[1]) {
        description = decodeHtml(descMatch[1]).slice(0, 450);
      }

      if (hasGate) {
        accessState = 'REQUIRES_AUTH';
        requiresAuth = true;
        statusNote =
          'Login wall, anti-bot gate, or DRM protection detected. Saved reference safely without bypassing restrictions; upload accessible PDF/transcript to process.';
      } else {
        const plainBody = decodeHtml(
          html
            .replace(/<script[\s\S]*?<\/script>/gi, ' ')
            .replace(/<style[\s\S]*?<\/style>/gi, ' ')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' '),
        ).slice(0, 8000);

        if (plainBody.length >= 160) {
          extractedPublicText = plainBody;
          accessState = 'PUBLIC';
          requiresAuth = false;
          statusNote = `Publicly accessible educational content retrieved from ${platformName}.`;
        }
      }
    }
  } catch {
    statusNote = requiresAuth
      ? `${platformName} batch portal has no configured official API. Upload your accessible lecture PDF, transcript, or notes to process with AI.`
      : `URL validated and saved (${platformName} metadata unavailable offline).`;
  }

  return {
    resourceType: ResourceType.WEBSITE_LINK,
    normalizedUrl: url.toString(),
    domain: hostname,
    platformCode,
    platformName,
    lectureType: isCoaching ? 'BATCH_LECTURE' : 'WEB_RESOURCE',
    integrationMode:
      accessState === 'REQUIRES_AUTH'
        ? 'MANUAL_FALLBACK'
        : extractedPublicText
          ? 'PUBLIC_HTML'
          : 'MANUAL_FALLBACK',
    officialApiAvailable: false,
    requiresAuth,
    accessState,
    suggestedTitle: pageTitle,
    description,
    channelName: platformName,
    videoId: null,
    playlistId: null,
    thumbnailUrl: null,
    transcriptText: extractedPublicText,
    transcriptSegments: extractedPublicText
      ? [{ startSeconds: 0, label: '00:00', text: extractedPublicText }]
      : [],
    transcriptStatus: extractedPublicText
      ? 'RETRIEVED'
      : requiresAuth
        ? 'RESTRICTED'
        : 'UNAVAILABLE',
    transcriptMessage: statusNote,
    metadata: {
      hostname,
      platformCode,
      platformName,
      accessState,
      requiresAuth,
      officialApiAvailable: false,
      transcriptStatus: extractedPublicText ? 'RETRIEVED' : 'UNAVAILABLE',
      restrictionNote: statusNote,
    },
  };
}

export async function detectPlatformFromUrl(
  rawUrl: string,
): Promise<PlatformDetectionResultDTO> {
  const inspected = await inspectExternalResourceUrl(rawUrl);
  return {
    normalizedUrl: inspected.normalizedUrl,
    domain: inspected.domain,
    platformCode: inspected.platformCode,
    platformName: inspected.platformName,
    lectureType: inspected.lectureType,
    integrationMode: inspected.integrationMode,
    officialApiAvailable: inspected.officialApiAvailable,
    requiresAuth: inspected.requiresAuth,
    accessState: inspected.accessState,
    suggestedTitle: inspected.suggestedTitle,
    channelName: inspected.channelName,
    videoId: inspected.videoId,
    playlistId: inspected.playlistId,
    thumbnailUrl: inspected.thumbnailUrl,
    statusNote: inspected.transcriptMessage,
    supportedFallbackActions: [
      'UPLOAD_AUDIO',
      'UPLOAD_VIDEO',
      'RECORD_AUDIO',
      'UPLOAD_TRANSCRIPT',
      'UPLOAD_PDF',
      'UPLOAD_NOTES',
    ],
  };
}
