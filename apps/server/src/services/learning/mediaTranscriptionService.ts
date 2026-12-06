import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { AIFeatureType, AIUsageStatus, ContentSourceMethod } from '@prisma/client';
import type {
  SpeechLanguageHint,
  SttProviderAvailabilityDTO,
  SttProviderId,
  TranscriptSegmentDTO,
  TranscriptionWarningDTO,
  UncertainScientificTermDTO,
} from '@universal-ai-learning/shared';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { aiRepository } from '../../repositories/ai.repository';
import { resourceRepository } from '../../repositories/resource.repository';
import { AppError } from '../../utils/AppError';
import {
  inspectAndValidateLectureMediaFile,
  type VerifiedMediaSignature,
} from '../../utils/storageSecurity';
import { sanitizeProviderErrorMessage } from '../ai/aiProvider';

const execFileAsync = promisify(execFile);

const MAX_SINGLE_PASS_STT_BYTES = 18 * 1024 * 1024; // 18 MB safe ceiling for single API/inline payload
const CHUNK_DURATION_SECONDS = 600; // 10-minute chunks for ffmpeg segmentation

interface AudioChunkPayload {
  chunkIndex: number;
  startOffsetSeconds: number;
  durationSeconds?: number;
  buffer: Buffer;
  mimeType: string;
  filename: string;
}

export interface SttTranscriptionOutcome {
  mediaKind: 'AUDIO' | 'VIDEO';
  checksumSha256: string;
  sttProviderUsed: Exclude<SttProviderId, 'auto'>;
  modelUsed: string;
  languageDetected: string;
  durationSeconds: number | null;
  segments: TranscriptSegmentDTO[];
  formattedText: string;
  wordCount: number;
  pages: Array<{
    pageNumber: number;
    chunkIndex: number;
    sourceMethod: ContentSourceMethod;
    contentText: string;
    wordCount: number;
    charCount: number;
  }>;
  uncertainTerms: UncertainScientificTermDTO[];
  transcriptionWarnings: TranscriptionWarningDTO[];
  fromCache: boolean;
}

export function formatSecondsAsTimestamp(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export async function checkFfmpegAvailable(): Promise<boolean> {
  const binary = env.stt.ffmpegPath || 'ffmpeg';
  try {
    await execFileAsync(binary, ['-version'], { timeout: 2500 });
    return true;
  } catch {
    return false;
  }
}

export async function getSttProviderAvailability(): Promise<SttProviderAvailabilityDTO> {
  const ffmpegAvailable = await checkFfmpegAvailable();
  return {
    configuredProvider: env.stt.provider,
    ffmpegAvailable,
    providers: [
      {
        id: 'groq_whisper',
        label: `Groq Whisper (${env.stt.groqWhisperModel})`,
        configured: Boolean(env.ai.groqApiKey),
        supportsVideoDirectly: ffmpegAvailable,
        supportsMixedHindiEnglish: true,
        quotaNote:
          'Fast speech-to-text via Groq API (groq_whisper); subject to Groq audio rate & minute quotas.',
      },
      {
        id: 'gemini',
        label: `Gemini Audio Understanding (${env.stt.geminiModel})`,
        configured: Boolean(env.ai.geminiApiKey),
        supportsVideoDirectly: true,
        supportsMixedHindiEnglish: true,
        quotaNote:
          'Subject to Gemini API rate & daily token limits; never assumed unlimited.',
      },
    ],
  };
}

async function resolveProviderOrder(
  requested: SttProviderId,
): Promise<Array<Exclude<SttProviderId, 'auto'>>> {
  if (requested !== 'auto') {
    return [requested];
  }

  const order: Array<Exclude<SttProviderId, 'auto'>> = [];
  if (env.stt.provider !== 'auto') {
    order.push(env.stt.provider);
  }

  if (env.ai.groqApiKey) {
    order.push('groq_whisper');
  }
  if (env.ai.geminiApiKey) {
    order.push('gemini');
  }

  return Array.from(new Set(order));
}

export async function extractAndChunkLectureAudio(params: {
  buffer: Buffer;
  media: VerifiedMediaSignature;
  originalFilename: string;
}): Promise<{ chunks: AudioChunkPayload[]; durationSeconds: number | null; extractedWithFfmpeg: boolean }> {
  const ffmpegAvailable = await checkFfmpegAvailable();

  if (!ffmpegAvailable) {
    if (params.buffer.length > MAX_SINGLE_PASS_STT_BYTES) {
      throw new AppError(
        422,
        'MEDIA_EXTRACTION_UNAVAILABLE',
        `Media file is ${(params.buffer.length / (1024 * 1024)).toFixed(1)} MB and server-side ffmpeg is not installed to extract/split audio into smaller chunks. Upload an MP3/M4A under 18 MB or install ffmpeg on the server.`,
      );
    }
    return {
      chunks: [
        {
          chunkIndex: 0,
          startOffsetSeconds: 0,
          buffer: params.buffer,
          mimeType: params.media.normalizedMimeType,
          filename: `lecture.${params.media.safeExtension}`,
        },
      ],
      durationSeconds: null,
      extractedWithFfmpeg: false,
    };
  }

  const binary = env.stt.ffmpegPath || 'ffmpeg';
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ual-stt-'));
  const inputPath = path.join(tempDir, `input.${params.media.safeExtension}`);

  try {
    await fs.writeFile(inputPath, params.buffer);

    let durationSeconds: number | null = null;
    try {
      const ffprobeBin = binary.replace(/ffmpeg(\.exe)?$/i, 'ffprobe$1');
      const { stdout } = await execFileAsync(
        ffprobeBin,
        [
          '-v',
          'error',
          '-show_entries',
          'format=duration',
          '-of',
          'default=noprint_wrappers=1:nokey=1',
          inputPath,
        ],
        { timeout: 10000 },
      );
      const parsedDur = Number(stdout.trim());
      if (Number.isFinite(parsedDur) && parsedDur > 0) {
        durationSeconds = Math.round(parsedDur);
      }
    } catch {
      // Duration optional if ffprobe unavailable
    }

    const segmentPattern = path.join(tempDir, 'chunk-%03d.mp3');
    await execFileAsync(
      binary,
      [
        '-y',
        '-i',
        inputPath,
        '-vn',
        '-ac',
        '1',
        '-ar',
        '16000',
        '-b:a',
        '48k',
        '-f',
        'segment',
        '-segment_time',
        String(CHUNK_DURATION_SECONDS),
        '-reset_timestamps',
        '1',
        segmentPattern,
      ],
      { timeout: 120000 },
    );

    const files = (await fs.readdir(tempDir))
      .filter((f) => f.startsWith('chunk-') && f.endsWith('.mp3'))
      .sort();

    if (files.length === 0) {
      throw new Error('No audio stream could be extracted from the uploaded media.');
    }

    const chunks: AudioChunkPayload[] = [];
    for (let i = 0; i < files.length; i += 1) {
      const fileBuf = await fs.readFile(path.join(tempDir, files[i]!));
      chunks.push({
        chunkIndex: i,
        startOffsetSeconds: i * CHUNK_DURATION_SECONDS,
        buffer: fileBuf,
        mimeType: 'audio/mpeg',
        filename: files[i]!,
      });
    }

    return {
      chunks,
      durationSeconds,
      extractedWithFfmpeg: true,
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    const msg =
      err instanceof Error ? err.message : 'Unable to extract audio track from media file.';
    throw new AppError(422, 'MEDIA_EXTRACTION_UNAVAILABLE', msg);
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}

export function partitionTranscriptForStorage(
  segments: TranscriptSegmentDTO[],
  sourceMethod: ContentSourceMethod = ContentSourceMethod.TRANSCRIPT,
): Array<{
  pageNumber: number;
  chunkIndex: number;
  sourceMethod: ContentSourceMethod;
  contentText: string;
  wordCount: number;
  charCount: number;
}> {
  if (segments.length === 0) return [];

  const pages: Array<{
    pageNumber: number;
    chunkIndex: number;
    sourceMethod: ContentSourceMethod;
    contentText: string;
    wordCount: number;
    charCount: number;
  }> = [];

  let currentLines: string[] = [];
  let currentWords = 0;
  let sectionStart = segments[0]!.startSeconds;
  let sectionEnd = segments[0]!.endSeconds ?? segments[0]!.startSeconds;

  const flush = () => {
    if (currentLines.length === 0) return;
    const header = `[Lecture Window ${formatSecondsAsTimestamp(sectionStart)} - ${formatSecondsAsTimestamp(sectionEnd)}]`;
    const body = `${header}\n${currentLines.join('\n')}`;
    const wordCount = body.split(/\s+/).filter(Boolean).length;
    pages.push({
      pageNumber: pages.length + 1,
      chunkIndex: 0,
      sourceMethod,
      contentText: body,
      wordCount,
      charCount: body.length,
    });
    currentLines = [];
    currentWords = 0;
  };

  for (const seg of segments) {
    const line = `[${seg.label}] ${seg.text}`;
    const words = line.split(/\s+/).filter(Boolean).length;
    const spanSeconds = seg.startSeconds - sectionStart;

    if (currentLines.length > 0 && (currentWords + words > 850 || spanSeconds >= 480)) {
      flush();
      sectionStart = seg.startSeconds;
    }

    currentLines.push(line);
    currentWords += words;
    sectionEnd = seg.endSeconds ?? seg.startSeconds;
  }

  flush();
  return pages;
}

export function analyzeTranscriptUncertainty(params: {
  segments: TranscriptSegmentDTO[];
  reportedTerms?: UncertainScientificTermDTO[];
  reportedWarnings?: TranscriptionWarningDTO[];
}): {
  segments: TranscriptSegmentDTO[];
  uncertainTerms: UncertainScientificTermDTO[];
  transcriptionWarnings: TranscriptionWarningDTO[];
} {
  const uncertainTerms = [...(params.reportedTerms ?? [])];
  const warnings = [...(params.reportedWarnings ?? [])];
  const seenTerms = new Set(
    uncertainTerms.map((t) => `${t.term.toLowerCase()}@${t.timestampLabel ?? ''}`),
  );
  const seenWarnings = new Set(
    warnings.map((w) => `${w.category}@${w.timestampLabel ?? ''}:${w.message}`),
  );

  const normalizedSegments = params.segments.map((seg) => {
    let flagged = Boolean(seg.uncertain);

    if (/\[(inaudible|unclear|noise|garbled|music|static)\]/i.test(seg.text)) {
      flagged = true;
      const key = `AUDIO_NOISE@${seg.label}:Unclear audio segment detected (${seg.label})`;
      if (!seenWarnings.has(key)) {
        seenWarnings.add(key);
        warnings.push({
          timestampLabel: seg.label,
          category: 'AUDIO_NOISE',
          message: `Audio clarity drop or inaudible speech at ${seg.label}. Review original lecture around this timestamp.`,
        });
      }
    }

    const termMatches = seg.text.matchAll(/\[\?([^?\]]{2,60})\?\]/g);
    for (const m of termMatches) {
      flagged = true;
      const candidate = m[1]!.trim();
      const tKey = `${candidate.toLowerCase()}@${seg.label}`;
      if (!seenTerms.has(tKey)) {
        seenTerms.add(tKey);
        uncertainTerms.push({
          term: candidate,
          timestampLabel: seg.label,
          reason: 'Marked uncertain during speech-to-text recognition.',
          suggestedCheck: `Verify spelling/formula for "${candidate}" in NCERT or textbook notes.`,
          confidence: 'LOW',
        });
      }
    }

    return {
      ...seg,
      uncertain: flagged || undefined,
    };
  });

  return {
    segments: normalizedSegments,
    uncertainTerms,
    transcriptionWarnings: warnings,
  };
}

async function transcribeChunkWithGroqWhisper(params: {
  endpointUrl: string;
  apiKey: string;
  model: string;
  providerLabel: string;
  chunk: AudioChunkPayload;
  languageHint: SpeechLanguageHint;
}): Promise<{
  segments: TranscriptSegmentDTO[];
  languageDetected: string;
  warnings: TranscriptionWarningDTO[];
}> {
  const form = new FormData();
  const blob = new Blob([new Uint8Array(params.chunk.buffer)], {
    type: params.chunk.mimeType,
  });
  form.append('file', blob, params.chunk.filename);
  form.append('model', params.model);
  form.append('response_format', 'verbose_json');
  form.append('timestamp_granularities[]', 'segment');

  if (params.languageHint === 'en') {
    form.append('language', 'en');
  } else if (params.languageHint === 'hi') {
    form.append('language', 'hi');
  } else {
    form.append(
      'prompt',
      'NEET UG science lecture possibly in Hindi, English, or mixed Hindi-English (Hinglish). Preserve physics, chemistry, and biology scientific terminology clearly.',
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 90000);
  try {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${params.apiKey}`,
    };

    const res = await fetch(params.endpointUrl, {
      method: 'POST',
      headers,
      body: form,
      signal: controller.signal,
    });

    if (res.status === 429) {
      throw new AppError(
        429,
        'RATE_LIMITED',
        `${params.providerLabel} rate limit or quota reached.`,
      );
    }

    const json = (await res.json().catch(() => ({}))) as {
      text?: string;
      language?: string;
      segments?: Array<{ start?: number; end?: number; text?: string; avg_logprob?: number }>;
      error?: { message?: string };
    };

    if (!res.ok) {
      throw new AppError(
        502,
        'AI_PROVIDER_ERROR',
        sanitizeProviderErrorMessage(
          json.error?.message || `${params.providerLabel} failed with HTTP ${res.status}.`,
        ),
      );
    }

    const warnings: TranscriptionWarningDTO[] = [];
    const offset = params.chunk.startOffsetSeconds;
    const rawSegs = json.segments ?? [];
    const mapped: TranscriptSegmentDTO[] =
      rawSegs.length > 0
        ? rawSegs
            .map((s) => {
              const start = Math.max(0, Math.floor((s.start ?? 0) + offset));
              const end =
                typeof s.end === 'number'
                  ? Math.max(start, Math.floor(s.end + offset))
                  : undefined;
              const lowConf = typeof s.avg_logprob === 'number' && s.avg_logprob < -0.85;
              const label = formatSecondsAsTimestamp(start);
              if (lowConf) {
                warnings.push({
                  timestampLabel: label,
                  category: 'AUDIO_NOISE',
                  message: `Low speech confidence near ${label}. Please verify scientific wording.`,
                });
              }
              return {
                startSeconds: start,
                endSeconds: end,
                label,
                text: (s.text ?? '').trim(),
                uncertain: lowConf || undefined,
              };
            })
            .filter((s) => Boolean(s.text))
        : (json.text ?? '').trim()
          ? [
              {
                startSeconds: offset,
                label: formatSecondsAsTimestamp(offset),
                text: (json.text ?? '').trim(),
              },
            ]
          : [];

    if (mapped.length === 0) {
      throw new AppError(
        502,
        'AI_PROVIDER_ERROR',
        `${params.providerLabel} returned an empty transcription.`,
      );
    }

    return {
      segments: mapped,
      languageDetected: json.language ?? params.languageHint,
      warnings,
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function transcribeChunkWithGemini(params: {
  chunk: AudioChunkPayload;
  languageHint: SpeechLanguageHint;
  model: string;
}): Promise<{
  segments: TranscriptSegmentDTO[];
  languageDetected: string;
  uncertainTerms: UncertainScientificTermDTO[];
  warnings: TranscriptionWarningDTO[];
  inputTokens: number;
  outputTokens: number;
}> {
  const apiKey = env.ai.geminiApiKey;
  if (!apiKey) {
    throw new AppError(
      503,
      'AI_NOT_CONFIGURED',
      'Gemini API key is not configured on backend for audio transcription.',
    );
  }

  const languageDirective =
    params.languageHint === 'hi'
      ? 'Transcribe spoken Hindi cleanly in Devanagari while keeping standard IUPAC names, formulas, and English scientific terms accurate.'
      : params.languageHint === 'en'
        ? 'Transcribe spoken English cleanly with accurate NEET scientific terminology.'
        : 'Speech may be English, Hindi, or mixed Hindi-English (Hinglish). Transcribe faithfully without translating away Hinglish terms, keeping scientific symbols/formulas accurate.';

  const isGemini3 = params.model.toLowerCase().includes('gemini-3');
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(params.model)}:generateContent`;

  const instruction = [
    'You are an accurate educational lecture speech-to-text transcriber.',
    languageDirective,
    'Rules:',
    '1. Never invent speech that is not in the audio.',
    '2. Break output into chronological timestamped segments from 00:00 onwards relative to this clip.',
    '3. If any scientific term, symbol, number, or phrase is unclear or hard to hear, list it in uncertainTerms AND wrap it like [?term?] in the segment text.',
    '4. If parts of audio are noisy, silent, or code-switched ambiguously, add a concise entry in transcriptionWarnings.',
    'Return ONLY valid JSON: { "detectedLanguage": string, "segments": [{ "startSeconds": number, "endSeconds"?: number, "text": string, "uncertain"?: boolean }], "uncertainTerms": [{ "term": string, "timestampLabel": string|null, "reason": string, "suggestedCheck": string, "confidence": "LOW"|"MEDIUM" }], "transcriptionWarnings": [{ "timestampLabel": string|null, "category": "AUDIO_NOISE"|"CODE_SWITCHING"|"TRUNCATED_OR_MISSING"|"PROVIDER_LIMIT", "message": string }] }.',
  ].join('\n');

  const payload: Record<string, unknown> = {
    contents: [
      {
        role: 'user',
        parts: [
          {
            inlineData: {
              mimeType: params.chunk.mimeType,
              data: params.chunk.buffer.toString('base64'),
            },
          },
          {
            text: `Transcribe chunk #${params.chunk.chunkIndex + 1} accurately as JSON.`,
          },
        ],
      },
    ],
    systemInstruction: {
      parts: [{ text: instruction }],
    },
    generationConfig: {
      temperature: 0.1,
      maxOutputTokens: 8192,
      responseMimeType: 'application/json',
      ...(isGemini3 ? { thinkingConfig: { thinkingLevel: 'MINIMAL' } } : {}),
    },
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 90000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const json = (await res.json().catch(() => ({}))) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
      error?: { message?: string };
    };

    if (res.status === 429) {
      throw new AppError(
        429,
        'RATE_LIMITED',
        json.error?.message || 'Gemini transcription rate/quota limit reached.',
      );
    }

    if (!res.ok) {
      throw new AppError(
        502,
        'AI_PROVIDER_ERROR',
        json.error?.message || `Gemini transcription returned HTTP ${res.status}.`,
      );
    }

    const rawText =
      json.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? '')
        .join('')
        .trim() ?? '';
    if (!rawText) {
      throw new AppError(502, 'AI_PROVIDER_ERROR', 'Gemini returned empty transcription.');
    }

    const parsed = JSON.parse(rawText) as {
      detectedLanguage?: string;
      segments?: Array<{
        startSeconds?: number;
        endSeconds?: number;
        text?: string;
        uncertain?: boolean;
      }>;
      uncertainTerms?: UncertainScientificTermDTO[];
      transcriptionWarnings?: TranscriptionWarningDTO[];
    };

    const offset = params.chunk.startOffsetSeconds;
    const segments: TranscriptSegmentDTO[] = (parsed.segments ?? [])
      .map((s) => {
        const start = Math.max(0, Math.floor((s.startSeconds ?? 0) + offset));
        const end =
          typeof s.endSeconds === 'number'
            ? Math.max(start, Math.floor(s.endSeconds + offset))
            : undefined;
        return {
          startSeconds: start,
          endSeconds: end,
          label: formatSecondsAsTimestamp(start),
          text: (s.text ?? '').trim(),
          uncertain: s.uncertain,
        };
      })
      .filter((s) => Boolean(s.text));

    if (segments.length === 0) {
      throw new AppError(
        502,
        'AI_PROVIDER_ERROR',
        'Gemini transcription parsed zero spoken segments.',
      );
    }

    return {
      segments,
      languageDetected: parsed.detectedLanguage ?? params.languageHint,
      uncertainTerms: parsed.uncertainTerms ?? [],
      warnings: parsed.transcriptionWarnings ?? [],
      inputTokens: json.usageMetadata?.promptTokenCount ?? 0,
      outputTokens: json.usageMetadata?.candidatesTokenCount ?? 0,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function transcribeLectureMedia(params: {
  userId: string;
  buffer: Buffer;
  filename: string;
  declaredMimeType: string;
  languageHint?: SpeechLanguageHint;
  sttProvider?: SttProviderId;
  forceRetranscribe?: boolean;
}): Promise<SttTranscriptionOutcome> {
  const media = inspectAndValidateLectureMediaFile(
    params.buffer,
    params.filename,
    params.declaredMimeType,
  );
  const languageHint: SpeechLanguageHint = params.languageHint ?? 'auto';
  const requestedProvider: SttProviderId = params.sttProvider ?? 'auto';

  const cacheKey = crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        checksum: media.checksumSha256,
        languageHint,
        requestedProvider,
      }),
    )
    .digest('hex');

  if (!params.forceRetranscribe) {
    const cached = await resourceRepository.findLectureTranscriptCache(cacheKey);
    if (cached) {
      await resourceRepository.recordLectureTranscriptCacheHit(cacheKey).catch(() => {});
      await aiRepository
        .logUsage({
          userId: params.userId,
          provider: 'cache',
          feature: AIFeatureType.NOTES,
          modelUsed: `stt-cache:${cached.sttProvider ?? 'cached'}`,
          inputTokens: 0,
          outputTokens: 0,
          latencyMs: 1,
          status: AIUsageStatus.SUCCESS,
        })
        .catch(() => {});

      const segs = Array.isArray(cached.segmentsJson)
        ? (cached.segmentsJson as unknown as TranscriptSegmentDTO[])
        : [];
      const uncertainTerms = Array.isArray(cached.uncertainTermsJson)
        ? (cached.uncertainTermsJson as unknown as UncertainScientificTermDTO[])
        : [];
      const warnings = Array.isArray(cached.transcriptionWarningsJson)
        ? (cached.transcriptionWarningsJson as unknown as TranscriptionWarningDTO[])
        : [];

      return {
        mediaKind: media.mediaKind,
        checksumSha256: media.checksumSha256,
        sttProviderUsed:
          (cached.sttProvider as Exclude<SttProviderId, 'auto'>) || 'gemini',
        modelUsed: `cached:${cached.sttProvider ?? 'stt'}`,
        languageDetected: cached.language,
        durationSeconds: cached.durationSeconds,
        segments: segs,
        formattedText: cached.transcriptText,
        wordCount: cached.wordCount,
        pages: partitionTranscriptForStorage(segs, ContentSourceMethod.TRANSCRIPT),
        uncertainTerms,
        transcriptionWarnings: warnings,
        fromCache: true,
      };
    }
  }

  const providerOrder = await resolveProviderOrder(requestedProvider);
  if (providerOrder.length === 0) {
    throw new AppError(
      503,
      'AI_NOT_CONFIGURED',
      'No Speech-to-Text engine is configured on this server. Configure GROQ_API_KEY (Groq Whisper) or GEMINI_API_KEY.',
    );
  }

  const extracted = await extractAndChunkLectureAudio({
    buffer: params.buffer,
    media,
    originalFilename: params.filename,
  });

  let lastError: unknown;
  for (const provider of providerOrder) {
    const startedAt = Date.now();
    try {
      const allSegments: TranscriptSegmentDTO[] = [];
      const allTerms: UncertainScientificTermDTO[] = [];
      const allWarnings: TranscriptionWarningDTO[] = [];
      let detectedLanguage: string = languageHint;
      let totalIn = 0;
      let totalOut = 0;
      let modelUsed = '';

      if (provider === 'groq_whisper') {
        if (!env.ai.groqApiKey) {
          throw new AppError(
            503,
            'AI_NOT_CONFIGURED',
            'GROQ_API_KEY is not configured for Groq Whisper transcription.',
          );
        }
        modelUsed = env.stt.groqWhisperModel;
        for (const chunk of extracted.chunks) {
          const out = await transcribeChunkWithGroqWhisper({
            endpointUrl: `${env.ai.groqBaseUrl}/audio/transcriptions`,
            apiKey: env.ai.groqApiKey,
            model: env.stt.groqWhisperModel,
            providerLabel: 'Groq Whisper',
            chunk,
            languageHint,
          });
          allSegments.push(...out.segments);
          allWarnings.push(...out.warnings);
          detectedLanguage = out.languageDetected;
        }
      } else {
        modelUsed = env.stt.geminiModel;
        for (const chunk of extracted.chunks) {
          const out = await transcribeChunkWithGemini({
            chunk,
            languageHint,
            model: env.stt.geminiModel,
          });
          allSegments.push(...out.segments);
          allTerms.push(...out.uncertainTerms);
          allWarnings.push(...out.warnings);
          detectedLanguage = out.languageDetected;
          totalIn += out.inputTokens;
          totalOut += out.outputTokens;
        }
      }

      const analyzed = analyzeTranscriptUncertainty({
        segments: allSegments,
        reportedTerms: allTerms,
        reportedWarnings: allWarnings,
      });

      const formattedText = analyzed.segments
        .map((s) => `[${s.label}] ${s.text}`)
        .join('\n');
      const wordCount = formattedText.split(/\s+/).filter(Boolean).length;
      const pages = partitionTranscriptForStorage(
        analyzed.segments,
        ContentSourceMethod.TRANSCRIPT,
      );

      await aiRepository
        .logUsage({
          userId: params.userId,
          provider: provider === 'groq_whisper' ? 'groq' : 'gemini',
          feature: AIFeatureType.NOTES,
          modelUsed: `stt:${modelUsed}`,
          inputTokens: totalIn,
          outputTokens: totalOut,
          latencyMs: Math.max(1, Date.now() - startedAt),
          status: AIUsageStatus.SUCCESS,
        })
        .catch(() => {});

      await resourceRepository
        .upsertLectureTranscriptCache({
          cacheKey,
          sourceKind: 'MEDIA_STT',
          normalizedSource: media.checksumSha256,
          language: detectedLanguage,
          sttProvider: provider,
          durationSeconds: extracted.durationSeconds,
          transcriptText: formattedText,
          segmentsJson: analyzed.segments as never,
          uncertainTermsJson: analyzed.uncertainTerms as never,
          transcriptionWarningsJson: analyzed.transcriptionWarnings as never,
          wordCount,
        })
        .catch((err) => logger.warn({ err }, 'Failed to cache lecture transcript'));

      return {
        mediaKind: media.mediaKind,
        checksumSha256: media.checksumSha256,
        sttProviderUsed: provider,
        modelUsed,
        languageDetected: detectedLanguage,
        durationSeconds: extracted.durationSeconds,
        segments: analyzed.segments,
        formattedText,
        wordCount,
        pages,
        uncertainTerms: analyzed.uncertainTerms,
        transcriptionWarnings: analyzed.transcriptionWarnings,
        fromCache: false,
      };
    } catch (err) {
      lastError = err;
      logger.warn(
        { provider, err: err instanceof Error ? err.message : 'STT failure' },
        'STT provider failed',
      );
      await aiRepository
        .logUsage({
          userId: params.userId,
          provider: provider === 'groq_whisper' ? 'groq' : 'gemini',
          feature: AIFeatureType.NOTES,
          modelUsed: `stt:${provider}`,
          inputTokens: 0,
          outputTokens: 0,
          latencyMs: Math.max(1, Date.now() - startedAt),
          status:
            err instanceof AppError && err.code === 'AI_NOT_CONFIGURED'
              ? AIUsageStatus.UNCONFIGURED
              : AIUsageStatus.ERROR,
          errorMessage: sanitizeProviderErrorMessage(
            err instanceof Error ? err.message.slice(0, 400) : 'STT failure',
          ),
        })
        .catch(() => {});
    }
  }

  if (lastError instanceof AppError) {
    throw lastError;
  }
  throw new AppError(
    503,
    'AI_PROVIDER_ERROR',
    'Speech-to-text transcription could not be completed. Verify your configured STT provider or paste an existing transcript.',
  );
}
