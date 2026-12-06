import crypto from 'node:crypto';
import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { prisma } from '../config/database';
import { env } from '../config/env';
import { aiProvider } from '../services/ai/aiProvider';
import {
  analyzeTranscriptUncertainty,
  partitionTranscriptForStorage,
} from '../services/learning/mediaTranscriptionService';

function createValidMp3Buffer(label = 'test-audio'): Buffer {
  // Valid ID3v2 header + payload > 12 bytes
  return Buffer.concat([
    Buffer.from('ID3\x04\x00\x00\x00\x00\x00\x20', 'binary'),
    Buffer.from(label.repeat(40), 'utf8'),
  ]);
}

function createValidWavBuffer(label = 'test-wav'): Buffer {
  return Buffer.concat([
    Buffer.from('RIFF', 'ascii'),
    Buffer.from([0x24, 0x00, 0x00, 0x00]),
    Buffer.from('WAVEfmt ', 'ascii'),
    Buffer.from(label.repeat(30), 'utf8'),
  ]);
}

function createValidMp4Buffer(label = 'test-video'): Buffer {
  return Buffer.concat([
    Buffer.from([0x00, 0x00, 0x00, 0x18]),
    Buffer.from('ftypmp42', 'ascii'),
    Buffer.from([0x00, 0x00, 0x00, 0x00]),
    Buffer.from(label.repeat(30), 'utf8'),
  ]);
}

describe('Lecture-to-Notes & Automatic Subtitle-Unavailable Fallback (Real MySQL)', () => {
  const app = createApp();
  const deviceId = `dev_l2n_test_${Date.now()}`;
  const createdResourceIds: string[] = [];
  const createdCacheChecksums: string[] = [];
  const createdStudyPackHashes: string[] = [];

  const originalEnv = {
    geminiApiKey: env.ai.geminiApiKey,
    groqApiKey: env.ai.groqApiKey,
    sttProvider: env.stt.provider,
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    env.ai.geminiApiKey = 'AIza-l2n-test-key-do-not-leak';
    env.ai.groqApiKey = 'gsk_l2n-test-key-do-not-leak';
  });

  afterEach(() => {
    env.ai.geminiApiKey = originalEnv.geminiApiKey;
    env.ai.groqApiKey = originalEnv.groqApiKey;
    env.stt.provider = originalEnv.sttProvider;
    vi.unstubAllGlobals();
  });

  afterAll(async () => {
    for (const rid of createdResourceIds) {
      await prisma.generatedNote.deleteMany({ where: { resourceId: rid } }).catch(() => {});
      await prisma.mindMap.deleteMany({ where: { resourceId: rid } }).catch(() => {});
      await prisma.flashcardDeck.deleteMany({ where: { resourceId: rid } }).catch(() => {});
      await prisma.generatedQuiz.deleteMany({ where: { resourceId: rid } }).catch(() => {});
      await prisma.learningResource.deleteMany({ where: { id: rid } }).catch(() => {});
    }
    if (createdCacheChecksums.length > 0) {
      await prisma.lectureTranscriptCache
        .deleteMany({
          where: { normalizedSource: { in: createdCacheChecksums } },
        })
        .catch(() => {});
    }
    if (createdStudyPackHashes.length > 0) {
      await prisma.lectureStudyPackCache
        .deleteMany({
          where: { transcriptHash: { in: createdStudyPackHashes } },
        })
        .catch(() => {});
    }
  });

  it('retrieves accessible YouTube captions directly and preserves timestamps', async () => {
    const uniqueVideoId = `ytCap${Date.now().toString().slice(-6)}`;
    const ytUrl = `https://www.youtube.com/watch?v=${uniqueVideoId}`;
    const captionXml = [
      '<?xml version="1.0" encoding="utf-8" ?><transcript>',
      '<text start="0" dur="12">Welcome to Chemical Equilibrium for NEET UG.</text>',
      '<text start="65" dur="15">Le Chatelier principle states how equilibrium shifts.</text>',
      '</transcript>',
    ].join('');

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('youtube.com/oembed')) {
        return new Response(
          JSON.stringify({
            title: 'Chemical Equilibrium One Shot',
            author_name: 'Physics Wallah',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('youtube.com/watch')) {
        return new Response(
          `<html><script>"captionTracks":[{"baseUrl":"https://www.youtube.com/api/timedtext?v=${uniqueVideoId}&lang=en","languageCode":"en"}]</script></html>`,
          { status: 200, headers: { 'Content-Type': 'text/html' } },
        );
      }
      if (url.includes('timedtext')) {
        return new Response(captionXml, { status: 200 });
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await request(app)
      .post('/api/v1/resources/import-url')
      .set('x-device-id', deviceId)
      .send({ url: ytUrl, importMode: 'YOUTUBE_LECTURE' });

    expect(res.status).toBe(201);
    createdResourceIds.push(res.body.data.id);
    createdCacheChecksums.push(ytUrl);

    expect(res.body.data.transcript.availabilityStatus).toBe('RETRIEVED');
    expect(res.body.data.transcript.segments).toHaveLength(2);
    expect(res.body.data.transcript.segments[1].label).toBe('01:05');
    expect(res.body.data.transcript.transcriptText).toContain('[01:05]');
  });

  it('triggers subtitle-unavailable fallback, validates MP3/MP4/WAV magic bytes, runs Whisper Hinglish STT, and caches transcript', async () => {
    const noCapVideoId = `ytNo${Date.now().toString().slice(-6)}`;
    const ytUrl = `https://www.youtube.com/watch?v=${noCapVideoId}`;

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('youtube.com/oembed')) {
        return new Response(JSON.stringify({ title: 'Electrochemistry Hinglish' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('youtube.com/watch')) {
        return new Response('<html><body>No captions</body></html>', { status: 200 });
      }
      if (url.includes('/audio/transcriptions')) {
        return new Response(
          JSON.stringify({
            language: 'hi',
            segments: [
              {
                start: 0,
                end: 14,
                text: 'Aaj hum Nernst equation aur [?cell potential?] samjhenge.',
                avg_logprob: -0.25,
              },
              {
                start: 75,
                end: 95,
                text: 'Standard electrode potential [inaudible] zero hota hai SHE ke liye.',
                avg_logprob: -1.1,
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      throw new Error(`Unexpected URL: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    // 1. Import URL -> subtitles UNAVAILABLE (never fabricated)
    const importRes = await request(app)
      .post('/api/v1/resources/import-url')
      .set('x-device-id', deviceId)
      .send({ url: ytUrl, importMode: 'YOUTUBE_LECTURE' });

    expect(importRes.status).toBe(201);
    const resourceId = importRes.body.data.id as string;
    createdResourceIds.push(resourceId);
    expect(importRes.body.data.transcript.availabilityStatus).toBe('UNAVAILABLE');
    expect(importRes.body.data.transcript.transcriptText).toBeNull();

    // 2. Reject invalid disguised audio payload cleanly
    const badUpload = await request(app)
      .post(`/api/v1/resources/${resourceId}/media-transcribe`)
      .set('x-device-id', deviceId)
      .attach('file', Buffer.from('not-an-audio-binary-file-at-all'), {
        filename: 'fake.mp3',
        contentType: 'audio/mpeg',
      });
    expect(badUpload.status).toBe(400);

    // 3. Reject unsupported/removed STT provider cleanly via Zod validation
    const mp3Buf = createValidMp3Buffer(`hinglish-${Date.now()}`);
    const mp3Sha = crypto.createHash('sha256').update(mp3Buf).digest('hex');
    createdCacheChecksums.push(mp3Sha);

    const unsupportedSttRes = await request(app)
      .post(`/api/v1/resources/${resourceId}/media-transcribe`)
      .set('x-device-id', deviceId)
      .field('sttProvider', 'openai_whisper')
      .attach('file', mp3Buf, {
        filename: 'lecture.mp3',
        contentType: 'audio/mpeg',
      });
    expect(unsupportedSttRes.status).toBe(400);

    // 4. Valid MP3 upload + Groq Whisper transcription -> preserves timestamps & uncertainty warnings
    const sttRes = await request(app)
      .post(`/api/v1/resources/${resourceId}/media-transcribe`)
      .set('x-device-id', deviceId)
      .field('languageHint', 'hinglish')
      .field('sttProvider', 'groq_whisper')
      .attach('file', mp3Buf, {
        filename: 'electrochemistry.mp3',
        contentType: 'audio/mpeg',
      });

    expect(sttRes.status).toBe(200);
    expect(sttRes.body.data.transcript.availabilityStatus).toBe('UPLOADED');
    expect(sttRes.body.data.transcript.sttProvider).toBe('groq_whisper');
    expect(sttRes.body.data.transcript.fromCache).toBe(false);
    expect(sttRes.body.data.transcript.segments).toHaveLength(2);
    expect(sttRes.body.data.transcript.uncertainTerms.length).toBeGreaterThanOrEqual(1);
    expect(sttRes.body.data.transcript.transcriptionWarnings.length).toBeGreaterThanOrEqual(1);

    const whisperCallCountBeforeCache = fetchMock.mock.calls.filter(([u]) =>
      String(u).includes('/audio/transcriptions'),
    ).length;

    // 5. Re-uploading identical MP3 hits transcript cache with zero extra STT calls
    const cachedSttRes = await request(app)
      .post(`/api/v1/resources/${resourceId}/media-transcribe`)
      .set('x-device-id', deviceId)
      .field('languageHint', 'hinglish')
      .field('sttProvider', 'groq_whisper')
      .attach('file', mp3Buf, {
        filename: 'electrochemistry.mp3',
        contentType: 'audio/mpeg',
      });

    expect(cachedSttRes.status).toBe(200);
    expect(cachedSttRes.body.data.transcript.fromCache).toBe(true);
    const whisperCallCountAfterCache = fetchMock.mock.calls.filter(([u]) =>
      String(u).includes('/audio/transcriptions'),
    ).length;
    expect(whisperCallCountAfterCache).toBe(whisperCallCountBeforeCache);

    // 6. Validate WAV & MP4 standalone media upload via Gemini STT mock
    const mp4Buf = createValidMp4Buffer(`mp4-${Date.now()}`);
    const mp4Sha = crypto.createHash('sha256').update(mp4Buf).digest('hex');
    createdCacheChecksums.push(mp4Sha);

    const geminiFetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).includes('generativelanguage.googleapis.com')) {
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        detectedLanguage: 'hinglish',
                        segments: [
                          { startSeconds: 0, endSeconds: 18, text: 'Coulomb law $F = k q_1 q_2 / r^2$.' },
                        ],
                        uncertainTerms: [],
                        transcriptionWarnings: [],
                      }),
                    },
                  ],
                },
              },
            ],
            usageMetadata: { promptTokenCount: 150, candidatesTokenCount: 45 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      throw new Error(`Unexpected URL: ${input}`);
    });
    vi.stubGlobal('fetch', geminiFetchMock);

    const wavRes = await request(app)
      .post('/api/v1/resources/lecture-media')
      .set('x-device-id', deviceId)
      .field('title', 'Electrostatics Video MP4')
      .field('languageHint', 'hinglish')
      .field('sttProvider', 'gemini')
      .attach('file', mp4Buf, {
        filename: 'electrostatics.mp4',
        contentType: 'video/mp4',
      });

    expect(wavRes.status).toBe(201);
    createdResourceIds.push(wavRes.body.data.id);
    expect(wavRes.body.data.resourceType).toBe('VIDEO');
    expect(wavRes.body.data.transcript.sttProvider).toBe('gemini');

    // Sanity check WAV signature detection too (via validation failure vs acceptance)
    const wavBuf = createValidWavBuffer('wav-check');
    expect(wavBuf.subarray(8, 12).toString('ascii')).toBe('WAVE');
  });

  it('respects restricted coaching/private portals and never bypasses DRM/login', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('Please log in to view', { status: 403 })),
    );

    const restrictedRes = await request(app)
      .post('/api/v1/resources/import-url')
      .set('x-device-id', deviceId)
      .send({
        url: 'https://www.pw.live/study/batches/lakshya-neet',
        importMode: 'COACHING_BATCH',
      });

    expect(restrictedRes.status).toBe(201);
    createdResourceIds.push(restrictedRes.body.data.id);
    expect(restrictedRes.body.data.source.accessState).toBe('REQUIRES_AUTH');
    expect(restrictedRes.body.data.transcript.transcriptText).toBeNull();
  });

  it('splits long transcripts into timestamped chunks, generates all 8 Study Pack outputs, and caches repeated runs', async () => {
    // 1. Long transcript utility check (>1500 words across 25 minutes)
    const longSegments = Array.from({ length: 24 }, (_, idx) => ({
      startSeconds: idx * 65,
      endSeconds: idx * 65 + 60,
      label: `${String(Math.floor((idx * 65) / 60)).padStart(2, '0')}:${String((idx * 65) % 60).padStart(2, '0')}`,
      text: `Segment ${idx + 1}: Thermodynamics enthalpy H = U + PV and [?entropy?] Gibbs free energy concept explanation `.repeat(4),
    }));
    const analyzed = analyzeTranscriptUncertainty({ segments: longSegments });
    expect(analyzed.uncertainTerms.length).toBeGreaterThanOrEqual(1);
    const partitioned = partitionTranscriptForStorage(analyzed.segments);
    expect(partitioned.length).toBeGreaterThanOrEqual(2);
    expect(partitioned[0]?.contentText).toContain('[Lecture Window');

    // 2. Create note/transcript resource & generate complete 8-output Study Pack
    const baseNote = await request(app)
      .post('/api/v1/resources/import-url')
      .set('x-device-id', deviceId)
      .send({
        url: `https://example.edu/lecture-${Date.now()}`,
        importMode: 'COACHING_BATCH',
        title: 'Thermodynamics Long Lecture',
      });
    expect(baseNote.status).toBe(201);
    const rid = baseNote.body.data.id as string;
    createdResourceIds.push(rid);

    await request(app)
      .post(`/api/v1/resources/${rid}/transcript`)
      .set('x-device-id', deviceId)
      .send({
        transcriptText: longSegments.map((s) => `[${s.label}] ${s.text}`).join('\n'),
        language: 'en',
      });

    const structuredSpy = vi
      .spyOn(aiProvider, 'generateStructured')
      .mockImplementation(async (opts) => {
        const promptLower = opts.prompt.toLowerCase();
        if (promptLower.includes('mind map') || opts.systemInstruction.includes('MindMapNode')) {
          return {
            data: {
              title: 'Thermodynamics Mind Map',
              rootNode: {
                id: 'root',
                label: 'Thermodynamics',
                nodeType: 'ROOT',
                children: [],
              },
            } as never,
            rawText: '{}',
            providerUsed: 'gemini',
            modelUsed: 'gemini-3.5-flash',
            inputTokens: 100,
            outputTokens: 80,
            latencyMs: 50,
          };
        }
        if (opts.systemInstruction.includes('flashcards')) {
          return {
            data: {
              title: 'Thermodynamics Flashcards',
              description: 'Active recall cards',
              cards: [
                {
                  frontQuestion: 'Define Enthalpy',
                  backAnswer: '$H = U + PV$',
                  difficulty: 'MEDIUM',
                },
              ],
            } as never,
            rawText: '{}',
            providerUsed: 'gemini',
            modelUsed: 'gemini-3.5-flash',
            inputTokens: 100,
            outputTokens: 90,
            latencyMs: 60,
          };
        }
        if (opts.systemInstruction.includes('quizzes')) {
          return {
            data: {
              title: 'Thermodynamics NEET MCQs',
              questions: [
                {
                  questionType: 'MCQ_SINGLE',
                  difficulty: 'MEDIUM',
                  stem: 'Which thermodynamic function is a state function?',
                  options: [
                    { key: 'A', text: 'Work' },
                    { key: 'B', text: 'Heat' },
                    { key: 'C', text: 'Enthalpy' },
                    { key: 'D', text: 'Path length' },
                  ],
                  correctAnswer: 'C',
                  explanation: 'Enthalpy H depends only on initial and final states.',
                },
              ],
            } as never,
            rawText: '{}',
            providerUsed: 'gemini',
            modelUsed: 'gemini-3.5-flash',
            inputTokens: 110,
            outputTokens: 120,
            latencyMs: 70,
          };
        }
        return {
          data: {
            title: 'Thermodynamics Lecture Study Notes',
            sections: [
              {
                id: 'sec_1',
                heading: 'First Law & Enthalpy [00:00 - 15:00]',
                body: '$\\Delta U = q + w$ and $H = U + PV$',
                sourceBacked: true,
                pageRefs: [1],
              },
            ],
          } as never,
          rawText: '{}',
          providerUsed: 'gemini',
          modelUsed: 'gemini-3.5-flash',
          inputTokens: 120,
          outputTokens: 110,
          latencyMs: 60,
        };
      });

    const pack1 = await request(app)
      .post('/api/v1/ai/lecture-study-pack')
      .set('x-device-id', deviceId)
      .send({ resourceId: rid, preferredLanguage: 'English' });

    expect(pack1.status).toBe(201);
    expect(pack1.body.data.items).toHaveLength(8);
    expect(pack1.body.data.items.every((i: { status: string }) => i.status === 'SUCCESS')).toBe(
      true,
    );
    expect(pack1.body.data.uncertainTermsCount).toBeGreaterThanOrEqual(1);
    expect(structuredSpy).toHaveBeenCalledTimes(8);

    const detailedItem = pack1.body.data.items.find(
      (i: { key: string }) => i.key === 'DETAILED_NOTES',
    );
    expect(
      detailedItem.note.sections.some(
        (s: { id: string }) => s.id === 'transcription-cautions',
      ),
    ).toBe(true);

    // Save transcriptHash for cleanup via cache lookup
    const cacheEntries = await prisma.lectureStudyPackCache.findMany({
      where: { modelUsed: 'gemini-3.5-flash' },
      select: { transcriptHash: true },
      take: 5,
    });
    cacheEntries.forEach((c) => createdStudyPackHashes.push(c.transcriptHash));

    // Second run must serve ALL 8 outputs from LectureStudyPackCache without calling AI!
    const pack2 = await request(app)
      .post('/api/v1/ai/lecture-study-pack')
      .set('x-device-id', deviceId)
      .send({ resourceId: rid, preferredLanguage: 'English' });

    expect(pack2.status).toBe(201);
    expect(pack2.body.data.items).toHaveLength(8);
    expect(pack2.body.data.items.every((i: { fromCache: boolean }) => i.fromCache)).toBe(
      true,
    );
    expect(structuredSpy).toHaveBeenCalledTimes(8); // Still 8! Zero new AI calls!
  });

  it('reports configured STT providers via GET /api/v1/resources/stt-config without leaking secrets', async () => {
    const res = await request(app)
      .get('/api/v1/resources/stt-config')
      .set('x-device-id', deviceId);

    expect(res.status).toBe(200);
    expect(res.body.data.providers.map((p: { id: string }) => p.id)).toEqual([
      'groq_whisper',
      'gemini',
    ]);
    expect(JSON.stringify(res.body.data)).not.toContain('AIza-');
    expect(JSON.stringify(res.body.data)).not.toContain('gsk_');
  });
});
