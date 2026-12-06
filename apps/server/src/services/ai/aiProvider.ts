import { AsyncLocalStorage } from 'node:async_hooks';
import crypto from 'node:crypto';
import { AIFeatureType, AIUsageStatus } from '@prisma/client';
import type {
  AIOfficialQuotaSnapshot,
  AIProviderId,
} from '@universal-ai-learning/shared';
import {
  formatStudentPlainText,
  sanitizeAiStudentFormatting,
} from '@universal-ai-learning/shared';
import { z } from 'zod';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { aiRepository } from '../../repositories/ai.repository';
import { AppError } from '../../utils/AppError';
import {
  AI_PROVIDER_CATALOG,
  AI_PROVIDER_PRIORITY_ORDER,
  estimateTokenCostUsd,
  getEffectivePolicySettings,
  getProviderDefaultModel,
  isModelFreeTier,
  isModelValidForProvider,
  isProviderAvailable,
  isProviderConfigured,
  isProviderEnabled,
  providerSupportsVision,
  resolveSystemDefaultProvider,
  syncRuntimeAISettings,
} from './aiCatalog';

export interface AIRequestExecutionContext {
  userId?: string;
  provider?: AIProviderId;
  model?: string | null;
}

export const aiExecutionStorage = new AsyncLocalStorage<AIRequestExecutionContext>();

export function getActiveAIRequestContext(): AIRequestExecutionContext | undefined {
  return aiExecutionStorage.getStore();
}

function getUnknownErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return String(err ?? 'Unknown error');
}

const SKIP_SANITIZE_STRUCTURED_KEYS = new Set([
  'id',
  'resourceId',
  'subjectId',
  'chapterId',
  'topicId',
  'examId',
  'key',
  'optionKey',
  'correctAnswer',
  'correctAnswerKey',
  'difficulty',
  'questionType',
  'nodeType',
  'itemType',
  'actionType',
  'priority',
  'confidence',
  'category',
  'providerId',
  'model',
  'detectedLanguage',
  'timestampLabel',
]);

const PLAIN_TEXT_STRUCTURED_KEYS = new Set(['label', 'relationship', 'subtopic']);

function sanitizeStructuredOutputStrings<T>(value: T, keyName?: string): T {
  if (typeof value === 'string') {
    if (keyName && SKIP_SANITIZE_STRUCTURED_KEYS.has(keyName)) {
      return value;
    }
    if (keyName && PLAIN_TEXT_STRUCTURED_KEYS.has(keyName)) {
      return formatStudentPlainText(value) as T;
    }
    return sanitizeAiStudentFormatting(value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeStructuredOutputStrings(item, keyName)) as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = sanitizeStructuredOutputStrings(v, k);
    }
    return out as T;
  }
  return value;
}

export interface AITextGenerationOptions {
  prompt: string;
  systemInstruction?: string;
  model?: string;
  providerOverride?: AIProviderId;
  temperature?: number;
  maxTokens?: number;
  maxOutputTokens?: number;
  imageBase64?: string;
  imageMimeType?: string;
  bypassCache?: boolean;
  disableFallback?: boolean;
  timeoutMs?: number;
}

export interface AITextResult {
  text: string;
  modelUsed: string;
  providerUsed: AIProviderId;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  fromCache?: boolean;
}

export interface AIStructuredGenerationOptions<T> extends AITextGenerationOptions {
  schema: z.ZodType<T, z.ZodTypeDef, unknown>;
}

export interface AIStructuredResult<T> {
  data: T;
  rawText: string;
  modelUsed: string;
  providerUsed: AIProviderId;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  fromCache?: boolean;
}

export interface AIProvider {
  readonly providerId: AIProviderId;
  isConfigured(): boolean;
  generateText(options: AITextGenerationOptions): Promise<AITextResult>;
  generateStructured<T>(
    options: AIStructuredGenerationOptions<T>,
  ): Promise<AIStructuredResult<T>>;
}

export interface AIProviderRuntimeHealth {
  lastCheckedAt: string | null;
  lastSuccessfulAt: string | null;
  lastError: string | null;
  isQuotaExhausted: boolean;
  officialRemainingQuota: AIOfficialQuotaSnapshot | null;
}

const runtimeHealthMap: Record<AIProviderId, AIProviderRuntimeHealth> = {
  gemini: {
    lastCheckedAt: null,
    lastSuccessfulAt: null,
    lastError: null,
    isQuotaExhausted: false,
    officialRemainingQuota: null,
  },
  groq: {
    lastCheckedAt: null,
    lastSuccessfulAt: null,
    lastError: null,
    isQuotaExhausted: false,
    officialRemainingQuota: null,
  },
  openrouter: {
    lastCheckedAt: null,
    lastSuccessfulAt: null,
    lastError: null,
    isQuotaExhausted: false,
    officialRemainingQuota: null,
  },
};

export function getProviderRuntimeHealth(providerId: AIProviderId): AIProviderRuntimeHealth {
  return runtimeHealthMap[providerId];
}

export function sanitizeProviderErrorMessage(raw: string): string {
  return raw
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
    .replace(/AQ\.[0-9A-Za-z_.-]{10,}/g, '[REDACTED_KEY]')
    .replace(/gsk_[0-9A-Za-z_.-]{10,}/g, '[REDACTED_KEY]')
    .replace(/sk-or-v1-[0-9A-Za-z_.-]{10,}/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[0-9A-Za-z_.-]{10,}/gi, 'Bearer [REDACTED]')
    .replace(/[?&]key=[^&\s]+/gi, '?key=[REDACTED]');
}

function isQuotaErrorStatusOrMessage(status: number, message: string): boolean {
  if (status === 429) return true;
  return /quota|rate.?limit|too many requests|resource.?exhausted|insufficient_quota|free_model_daily/i.test(
    message,
  );
}

function recordProviderHealth(
  providerId: AIProviderId,
  update: {
    ok: boolean;
    error?: string | null;
    isQuotaExhausted?: boolean;
    officialRemainingQuota?: AIOfficialQuotaSnapshot | null;
  },
) {
  const nowIso = new Date().toISOString();
  const prev = runtimeHealthMap[providerId];
  runtimeHealthMap[providerId] = {
    lastCheckedAt: nowIso,
    lastSuccessfulAt: update.ok ? nowIso : prev.lastSuccessfulAt,
    lastError: update.ok ? null : sanitizeProviderErrorMessage(update.error ?? 'Unknown provider error'),
    isQuotaExhausted: update.ok
      ? false
      : Boolean(update.isQuotaExhausted ?? prev.isQuotaExhausted),
    officialRemainingQuota:
      update.officialRemainingQuota !== undefined
        ? update.officialRemainingQuota
        : prev.officialRemainingQuota,
  };
}

function buildMissingKeyError(providerId: AIProviderId): AppError {
  const envVarName =
    providerId === 'gemini'
      ? 'GEMINI_API_KEY'
      : providerId === 'groq'
        ? 'GROQ_API_KEY'
        : 'OPENROUTER_API_KEY';

  return new AppError(
    503,
    'AI_NOT_CONFIGURED',
    `${AI_PROVIDER_CATALOG[providerId].name} is not configured. Set ${envVarName} in your backend environment and retry.`,
  );
}

function buildDisabledProviderError(providerId: AIProviderId): AppError {
  return new AppError(
    503,
    'AI_PROVIDER_DISABLED',
    `${AI_PROVIDER_CATALOG[providerId].name} is currently disabled by administrator settings.`,
  );
}

function parseJsonFromResponseText(rawText: string): unknown {
  const trimmed = rawText.trim();
  const unfenced = trimmed
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(unfenced);
  } catch {
    const firstBrace = unfenced.indexOf('{');
    const lastBrace = unfenced.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(unfenced.slice(firstBrace, lastBrace + 1));
    }
    throw new AppError(
      502,
      'AI_INVALID_RESPONSE',
      'AI model returned non-JSON structured output. Please try again.',
    );
  }
}

function parseNumericHeader(headers: Headers, name: string): number | null {
  const val = headers.get(name);
  if (!val) return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function extractRateLimitSnapshot(
  providerId: AIProviderId,
  headers: Headers,
): AIOfficialQuotaSnapshot | null {
  if (providerId === 'gemini') {
    return null;
  }

  const remainingRequests =
    parseNumericHeader(headers, 'x-ratelimit-remaining-requests') ??
    parseNumericHeader(headers, 'ratelimit-remaining');
  const limitRequests =
    parseNumericHeader(headers, 'x-ratelimit-limit-requests') ??
    parseNumericHeader(headers, 'ratelimit-limit');
  const remainingTokens = parseNumericHeader(headers, 'x-ratelimit-remaining-tokens');
  const resetRaw =
    headers.get('x-ratelimit-reset-requests') ??
    headers.get('retry-after') ??
    headers.get('ratelimit-reset');

  if (remainingRequests === null && remainingTokens === null && limitRequests === null) {
    return null;
  }

  return {
    remainingRequests,
    limitRequests,
    remainingTokens,
    resetAt: resetRaw || null,
    sourceNote: `Live ${AI_PROVIDER_CATALOG[providerId].shortName} response rate-limit headers.`,
  };
}

// Budget & free-tier guard state (synced lazily on requests or explicitly by admin)
const budgetSnapshotCache = {
  fetchedAtMs: 0,
  spendTodayUsd: 0,
  spendThisMonthUsd: 0,
  requestsToday: 0,
};

export function resetBudgetCacheForTests(): void {
  budgetSnapshotCache.fetchedAtMs = 0;
  budgetSnapshotCache.spendTodayUsd = 0;
  budgetSnapshotCache.spendThisMonthUsd = 0;
  budgetSnapshotCache.requestsToday = 0;
}

export async function refreshSystemAiConfigFromDb(): Promise<void> {
  if (env.isTest) return;
  try {
    const row = await aiRepository.getSystemAiConfig();
    if (row) {
      syncRuntimeAISettings({
        defaultProvider: row.defaultProvider as AIProviderId,
        allowPaidModels: row.allowPaidModels,
        dailyUserRequestLimit: row.dailyUserRequestLimit,
        globalDailyRequestLimit: row.globalDailyRequestLimit,
        dailyBudgetUsd: Number(row.dailyBudgetUsd),
        monthlyBudgetUsd: Number(row.monthlyBudgetUsd),
        geminiEnabled: row.geminiEnabled,
        groqEnabled: row.groqEnabled,
        openrouterEnabled: row.openrouterEnabled,
        geminiDefaultModel: row.geminiDefaultModel,
        geminiReasoningModel: row.geminiReasoningModel,
        groqDefaultModel: row.groqDefaultModel,
        groqReasoningModel: row.groqReasoningModel,
        openrouterDefaultModel: row.openrouterDefaultModel,
        openrouterReasoningModel: row.openrouterReasoningModel,
      });
    }
  } catch {
    // Non-fatal in case migrations/tables are mocked in unit tests
  }
}

async function ensureFreshBudgetSnapshot(): Promise<typeof budgetSnapshotCache> {
  if (env.isTest) return budgetSnapshotCache;
  if (Date.now() - budgetSnapshotCache.fetchedAtMs < 15_000) {
    return budgetSnapshotCache;
  }
  try {
    const summary = await aiRepository.getGlobalUsageSummary();
    budgetSnapshotCache.fetchedAtMs = Date.now();
    budgetSnapshotCache.spendTodayUsd = summary.globalSpendTodayUsd;
    budgetSnapshotCache.spendThisMonthUsd = summary.globalSpendThisMonthUsd;
    budgetSnapshotCache.requestsToday = summary.globalRequestsToday;
  } catch {
    // Fail open when repository is spied cleanly in mocked tests
  }
  return budgetSnapshotCache;
}

export async function assertPaidModelAndBudgetAllowed(
  providerId: AIProviderId,
  modelId: string,
): Promise<void> {
  const free = isModelFreeTier(providerId, modelId);
  if (free) return;

  const policy = getEffectivePolicySettings();
  if (!policy.allowPaidModels) {
    throw new AppError(
      403,
      'PAID_MODEL_BLOCKED',
      `Model "${modelId}" on ${AI_PROVIDER_CATALOG[providerId].name} is a paid model and paid-model usage is currently blocked.`,
    );
  }

  const snap = await ensureFreshBudgetSnapshot();
  if (
    (policy.dailyBudgetUsd >= 0 && snap.spendTodayUsd >= policy.dailyBudgetUsd) ||
    (policy.monthlyBudgetUsd >= 0 && snap.spendThisMonthUsd >= policy.monthlyBudgetUsd)
  ) {
    throw new AppError(
      402,
      'PAID_MODEL_BUDGET_EXCEEDED',
      `Configured AI spending budget ($${policy.dailyBudgetUsd.toFixed(2)}/day, $${policy.monthlyBudgetUsd.toFixed(2)}/month) has been reached. Paid models are blocked.`,
    );
  }
}

// ============================================================================
// Short-Lived Cache & In-Flight Request Deduplication
// ============================================================================

interface CachedResponseEntry {
  expiresAt: number;
  result: AITextResult;
}

const RESPONSE_CACHE_TTL_MS = 10 * 60 * 1000;
const RESPONSE_CACHE_MAX_ENTRIES = 250;
const responseCache = new Map<string, CachedResponseEntry>();
const inFlightRequests = new Map<string, Promise<unknown>>();

export function clearCentralAICache(): void {
  responseCache.clear();
  inFlightRequests.clear();
}

function computeRequestDedupKey(
  kind: 'text' | 'structured',
  providerId: AIProviderId,
  modelId: string,
  options: AITextGenerationOptions,
): string {
  const hash = crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        kind,
        providerId,
        modelId,
        sys: options.systemInstruction ?? '',
        prompt: options.prompt,
        temp: options.temperature ?? 0.35,
        imgLen: options.imageBase64?.length ?? 0,
      }),
    )
    .digest('hex');
  return `${kind}:${providerId}:${hash}`;
}

function readShortResponseCache(key: string): AITextResult | null {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(key);
    return null;
  }
  return { ...entry.result, fromCache: true };
}

function writeShortResponseCache(key: string, result: AITextResult): void {
  if (responseCache.size >= RESPONSE_CACHE_MAX_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  responseCache.set(key, {
    expiresAt: Date.now() + RESPONSE_CACHE_TTL_MS,
    result,
  });
}

// ============================================================================
// 1. GOOGLE GEMINI ADAPTER
// ============================================================================

export class GeminiAIProvider implements AIProvider {
  readonly providerId: AIProviderId = 'gemini';

  isConfigured(): boolean {
    return isProviderConfigured('gemini');
  }

  async generateText(options: AITextGenerationOptions): Promise<AITextResult> {
    if (!this.isConfigured()) {
      throw buildMissingKeyError('gemini');
    }

    const model = options.model || getProviderDefaultModel('gemini');
    await assertPaidModelAndBudgetAllowed('gemini', model);

    const apiKey = env.ai.geminiApiKey!.trim();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model,
    )}:generateContent`;

    const parts: Array<Record<string, unknown>> = [{ text: options.prompt }];
    if (options.imageBase64) {
      parts.unshift({
        inlineData: {
          mimeType: options.imageMimeType || 'image/jpeg',
          data: options.imageBase64,
        },
      });
    }

    const maxTokens = Math.max(
      options.maxTokens ?? options.maxOutputTokens ?? 4096,
      128,
    );
    const isGemini3 = model.toLowerCase().includes('gemini-3');
    const generationConfig: Record<string, unknown> = {
      temperature: options.temperature ?? 0.35,
      maxOutputTokens: maxTokens,
      ...(isGemini3 && maxTokens <= 1024
        ? { thinkingConfig: { thinkingLevel: 'MINIMAL' } }
        : {}),
    };

    const body: Record<string, unknown> = {
      contents: [{ role: 'user', parts }],
      generationConfig,
    };

    if (options.systemInstruction) {
      body.systemInstruction = {
        parts: [{ text: options.systemInstruction }],
      };
    }

    return this.callGemini(url, apiKey, model, body, false, options.timeoutMs);
  }

  async generateStructured<T>(
    options: AIStructuredGenerationOptions<T>,
  ): Promise<AIStructuredResult<T>> {
    if (!this.isConfigured()) {
      throw buildMissingKeyError('gemini');
    }

    const model = options.model || getProviderDefaultModel('gemini');
    await assertPaidModelAndBudgetAllowed('gemini', model);

    const apiKey = env.ai.geminiApiKey!.trim();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model,
    )}:generateContent`;

    const parts: Array<Record<string, unknown>> = [{ text: options.prompt }];
    if (options.imageBase64) {
      parts.unshift({
        inlineData: {
          mimeType: options.imageMimeType || 'image/jpeg',
          data: options.imageBase64,
        },
      });
    }

    const requestedBudget = options.maxTokens ?? options.maxOutputTokens ?? 4096;
    const isGemini3 = model.toLowerCase().includes('gemini-3');
    const body: Record<string, unknown> = {
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: options.temperature ?? 0.2,
        maxOutputTokens: Math.max(requestedBudget, 2048),
        responseMimeType: 'application/json',
        ...(isGemini3 && requestedBudget <= 1024
          ? { thinkingConfig: { thinkingLevel: 'MINIMAL' } }
          : {}),
      },
    };

    if (options.systemInstruction) {
      body.systemInstruction = {
        parts: [{ text: options.systemInstruction }],
      };
    }

    const rawResult = await this.callGemini(url, apiKey, model, body, true, options.timeoutMs);
    const parsedJson = parseJsonFromResponseText(rawResult.text);
    const validated = options.schema.safeParse(parsedJson);
    if (!validated.success) {
      logger.warn(
        { zodIssues: validated.error.flatten(), model },
        'Gemini JSON did not match expected schema',
      );
      throw new AppError(
        502,
        'AI_INVALID_RESPONSE',
        'AI generated output that did not match the expected structure. Please retry.',
      );
    }

    return {
      data: validated.data,
      rawText: rawResult.text,
      modelUsed: rawResult.modelUsed,
      providerUsed: 'gemini',
      inputTokens: rawResult.inputTokens,
      outputTokens: rawResult.outputTokens,
      latencyMs: rawResult.latencyMs,
    };
  }

  private async callGemini(
    url: string,
    apiKey: string,
    model: string,
    body: Record<string, unknown>,
    isJsonMode: boolean,
    timeoutMs?: number,
  ): Promise<AITextResult> {
    const started = Date.now();
    const effectiveTimeoutMs = timeoutMs ?? 50000;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), effectiveTimeoutMs);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      const latencyMs = Date.now() - started;

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        const cleanMsg = sanitizeProviderErrorMessage(errText);
        const quotaExhausted = isQuotaErrorStatusOrMessage(response.status, cleanMsg);

        if (quotaExhausted) {
          recordProviderHealth('gemini', {
            ok: false,
            isQuotaExhausted: true,
            error: `Gemini rate limit or quota exhausted (HTTP ${response.status}).`,
          });
          throw new AppError(
            429,
            'RATE_LIMITED',
            'Gemini AI rate limit reached. Automatically falling back or please try again shortly.',
          );
        }

        const msg = `Google Gemini API error (${response.status}): ${cleanMsg.slice(0, 220)}`;
        recordProviderHealth('gemini', { ok: false, error: msg });
        throw new AppError(
          response.status >= 400 && response.status < 500 ? response.status : 502,
          'AI_PROVIDER_ERROR',
          msg,
        );
      }

      const json = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
        usageMetadata?: {
          promptTokenCount?: number;
          candidatesTokenCount?: number;
          totalTokenCount?: number;
        };
      };

      const rawText =
        json.candidates?.[0]?.content?.parts
          ?.map((p) => p.text ?? '')
          .join('')
          .trim() ?? '';

      if (!rawText) {
        const errMsg = `Gemini returned an empty ${isJsonMode ? 'structured ' : ''}response.`;
        recordProviderHealth('gemini', { ok: false, error: errMsg });
        throw new AppError(502, 'AI_INVALID_RESPONSE', errMsg);
      }

      recordProviderHealth('gemini', { ok: true, error: null });

      const inTok = json.usageMetadata?.promptTokenCount ?? 0;
      const outTok =
        json.usageMetadata?.candidatesTokenCount ??
        Math.max(0, (json.usageMetadata?.totalTokenCount ?? 0) - inTok);

      return {
        text: rawText,
        modelUsed: model,
        providerUsed: 'gemini',
        inputTokens: inTok,
        outputTokens: outTok,
        latencyMs,
      };
    } catch (err) {
      if (err instanceof AppError) throw err;
      const msg =
        err instanceof Error && err.name === 'AbortError'
          ? `Google Gemini API request timed out after ${Math.round(effectiveTimeoutMs / 1000)}s.`
          : sanitizeProviderErrorMessage(
              err instanceof Error ? err.message : 'Failed to reach Google Gemini API.',
            );
      recordProviderHealth('gemini', { ok: false, error: msg });
      throw new AppError(504, 'AI_PROVIDER_TIMEOUT', msg);
    } finally {
      clearTimeout(timeout);
    }
  }
}

// ============================================================================
// 2 & 3. OPENAI-COMPATIBLE ADAPTER FOR GROQ API & OPENROUTER API
// ============================================================================

class OpenAICompatibleChatAdapter implements AIProvider {
  constructor(
    public readonly providerId: 'groq' | 'openrouter',
    private readonly displayName: string,
    private readonly baseUrl: string,
    private readonly getApiKey: () => string | undefined,
    private readonly defaultModelFn: () => string,
    private readonly extraHeadersFn?: () => Record<string, string>,
  ) {}

  isConfigured(): boolean {
    return isProviderConfigured(this.providerId);
  }

  async generateText(options: AITextGenerationOptions): Promise<AITextResult> {
    if (!this.isConfigured()) {
      throw buildMissingKeyError(this.providerId);
    }
    const model = options.model || this.defaultModelFn();
    await assertPaidModelAndBudgetAllowed(this.providerId, model);

    if (options.imageBase64 && !providerSupportsVision(this.providerId, model)) {
      throw new AppError(
        400,
        'VISION_UNSUPPORTED',
        `${this.displayName} (${model}) does not support image input. Route image doubts to Gemini or OpenRouter multimodal.`,
      );
    }

    return this.callChatCompletions(model, options, false);
  }

  async generateStructured<T>(
    options: AIStructuredGenerationOptions<T>,
  ): Promise<AIStructuredResult<T>> {
    if (!this.isConfigured()) {
      throw buildMissingKeyError(this.providerId);
    }
    const model = options.model || this.defaultModelFn();
    await assertPaidModelAndBudgetAllowed(this.providerId, model);

    if (options.imageBase64 && !providerSupportsVision(this.providerId, model)) {
      throw new AppError(
        400,
        'VISION_UNSUPPORTED',
        `${this.displayName} (${model}) does not support image input.`,
      );
    }

    const rawResult = await this.callChatCompletions(model, options, true);
    const parsedJson = parseJsonFromResponseText(rawResult.text);
    const validated = options.schema.safeParse(parsedJson);

    if (!validated.success) {
      logger.warn(
        {
          provider: this.providerId,
          model: rawResult.modelUsed,
          zodIssues: validated.error.flatten(),
        },
        `${this.displayName} JSON output did not match schema`,
      );
      throw new AppError(
        502,
        'AI_INVALID_RESPONSE',
        `${this.displayName} returned malformed structured data. Please retry.`,
      );
    }

    return {
      data: validated.data,
      rawText: rawResult.text,
      modelUsed: rawResult.modelUsed,
      providerUsed: this.providerId,
      inputTokens: rawResult.inputTokens,
      outputTokens: rawResult.outputTokens,
      latencyMs: rawResult.latencyMs,
    };
  }

  private async callChatCompletions(
    model: string,
    options: AITextGenerationOptions,
    expectJson: boolean,
  ): Promise<AITextResult> {
    const apiKey = this.getApiKey()!.trim();
    const url = `${this.baseUrl}/chat/completions`;
    const started = Date.now();
    const effectiveTimeoutMs = options.timeoutMs ?? 50000;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), effectiveTimeoutMs);

    const messages: Array<{ role: 'system' | 'user'; content: unknown }> = [];
    if (options.systemInstruction) {
      messages.push({ role: 'system', content: options.systemInstruction });
    }

    if (options.imageBase64) {
      messages.push({
        role: 'user',
        content: [
          { type: 'text', text: options.prompt },
          {
            type: 'image_url',
            image_url: {
              url: `data:${options.imageMimeType || 'image/jpeg'};base64,${options.imageBase64}`,
            },
          },
        ],
      });
    } else {
      messages.push({ role: 'user', content: options.prompt });
    }

    const payload: Record<string, unknown> = {
      model,
      messages,
      temperature: options.temperature ?? (expectJson ? 0.2 : 0.35),
      max_tokens: Math.max(
        options.maxTokens ?? options.maxOutputTokens ?? 4096,
        expectJson ? 2048 : 512,
      ),
    };

    if (expectJson) {
      payload.response_format = { type: 'json_object' };
    }

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          ...(this.extraHeadersFn ? this.extraHeadersFn() : {}),
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      const latencyMs = Date.now() - started;
      const officialRemainingQuota = extractRateLimitSnapshot(
        this.providerId,
        response.headers,
      );

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        const cleanMsg = sanitizeProviderErrorMessage(errText);
        const quotaExhausted = isQuotaErrorStatusOrMessage(response.status, cleanMsg);

        if (quotaExhausted) {
          recordProviderHealth(this.providerId, {
            ok: false,
            isQuotaExhausted: true,
            error: `${this.displayName} rate limit or quota exhausted (HTTP ${response.status}).`,
            officialRemainingQuota,
          });
          throw new AppError(
            429,
            'RATE_LIMITED',
            `${this.displayName} rate limit reached. Try another provider or wait a moment.`,
          );
        }

        const msg = `${this.displayName} error (${response.status}): ${cleanMsg.slice(0, 220)}`;
        recordProviderHealth(this.providerId, {
          ok: false,
          error: msg,
          officialRemainingQuota,
        });
        throw new AppError(
          response.status >= 400 && response.status < 500 ? response.status : 502,
          'AI_PROVIDER_ERROR',
          msg,
        );
      }

      const json = (await response.json()) as {
        model?: string;
        choices?: Array<{
          message?: {
            content?: string | null;
            reasoning?: string | null;
          };
          finish_reason?: string | null;
        }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };

      const msgObj = json.choices?.[0]?.message;
      const content = msgObj?.content?.trim() ?? '';
      if (!content) {
        const errMsg = `${this.displayName} returned an empty response${
          json.choices?.[0]?.finish_reason === 'length'
            ? ' (output truncated during reasoning — increase max_tokens or switch model)'
            : ''
        }.`;
        recordProviderHealth(this.providerId, {
          ok: false,
          error: errMsg,
          officialRemainingQuota,
        });
        throw new AppError(502, 'AI_INVALID_RESPONSE', errMsg);
      }

      recordProviderHealth(this.providerId, {
        ok: true,
        error: null,
        officialRemainingQuota,
      });

      return {
        text: content,
        modelUsed: json.model || model,
        providerUsed: this.providerId,
        inputTokens: json.usage?.prompt_tokens ?? 0,
        outputTokens: json.usage?.completion_tokens ?? 0,
        latencyMs,
      };
    } catch (err) {
      if (err instanceof AppError) throw err;
      const msg =
        err instanceof Error && err.name === 'AbortError'
          ? `${this.displayName} request timed out after ${Math.round(effectiveTimeoutMs / 1000)}s.`
          : sanitizeProviderErrorMessage(
              err instanceof Error ? err.message : `Failed to reach ${this.displayName}.`,
            );
      recordProviderHealth(this.providerId, { ok: false, error: msg });
      throw new AppError(504, 'AI_PROVIDER_TIMEOUT', msg);
    } finally {
      clearTimeout(timeout);
    }
  }
}

export const geminiProvider = new GeminiAIProvider();

export const groqProvider = new OpenAICompatibleChatAdapter(
  'groq',
  'Groq API',
  env.ai.groqBaseUrl,
  () => env.ai.groqApiKey,
  () => getProviderDefaultModel('groq'),
);

export const openRouterProvider = new OpenAICompatibleChatAdapter(
  'openrouter',
  'OpenRouter API',
  env.ai.openrouterBaseUrl,
  () => env.ai.openrouterApiKey,
  () => getProviderDefaultModel('openrouter'),
  () => ({
    'HTTP-Referer': env.webAppUrl,
    'X-Title': 'UNIVERSAL AI LEARNING',
    'X-OpenRouter-Title': 'UNIVERSAL AI LEARNING',
  }),
);

export const PROVIDERS_BY_ID: Record<AIProviderId, AIProvider> = {
  gemini: geminiProvider,
  groq: groqProvider,
  openrouter: openRouterProvider,
};

export function getActiveExecutionTarget(
  requestedModel?: string,
  providerOverride?: AIProviderId,
): {
  providerId: AIProviderId;
  delegate: AIProvider;
  model: string;
} {
  const ctx = getActiveAIRequestContext();
  const providerId: AIProviderId =
    providerOverride ?? ctx?.provider ?? resolveSystemDefaultProvider();
  const delegate = PROVIDERS_BY_ID[providerId] ?? geminiProvider;
  const fallbackModel = getProviderDefaultModel(providerId);

  let model = requestedModel ?? ctx?.model ?? fallbackModel;
  const defaultGlobalModel = getProviderDefaultModel(resolveSystemDefaultProvider());
  if (
    providerId !== resolveSystemDefaultProvider() &&
    model === defaultGlobalModel &&
    !isModelValidForProvider(providerId, model)
  ) {
    model = fallbackModel;
  } else if (!isModelValidForProvider(providerId, model) && requestedModel) {
    // Allow custom catalog or env model if it already belongs cleanly, otherwise adapt cleanly
    if (!model.includes('/') && providerId !== 'gemini') {
      model = fallbackModel;
    } else if (providerId === 'gemini' && model.includes('/')) {
      model = fallbackModel;
    }
  }

  return { providerId, delegate, model };
}

function buildFallbackChain(
  primaryId: AIProviderId,
  options: AITextGenerationOptions,
): Array<{ providerId: AIProviderId; model: string }> {
  const chain: Array<{ providerId: AIProviderId; model: string }> = [];
  const target = getActiveExecutionTarget(options.model, primaryId);

  chain.push({ providerId: target.providerId, model: target.model });

  if (options.disableFallback) {
    return chain;
  }

  // Never silently auto-fallback AWAY from an explicit paid model request into paid alternatives;
  // only fall back automatically using strict free-tier default models on configured & enabled providers.
  for (const candidateId of AI_PROVIDER_PRIORITY_ORDER) {
    if (candidateId === target.providerId) continue;
    if (!isProviderAvailable(candidateId)) continue;

    const candidateModel = getProviderDefaultModel(candidateId);
    if (!isModelFreeTier(candidateId, candidateModel)) {
      continue;
    }
    if (options.imageBase64 && !providerSupportsVision(candidateId, candidateModel)) {
      continue;
    }

    chain.push({ providerId: candidateId, model: candidateModel });
  }

  return chain;
}

export class MultiAIRoutingProvider implements AIProvider {
  get providerId(): AIProviderId {
    return getActiveExecutionTarget().providerId;
  }

  isConfigured(): boolean {
    const primary = getActiveExecutionTarget();
    if (isProviderAvailable(primary.providerId)) return true;
    return AI_PROVIDER_PRIORITY_ORDER.some((id) => isProviderAvailable(id));
  }

  async generateText(options: AITextGenerationOptions): Promise<AITextResult> {
    await refreshSystemAiConfigFromDb();
    const initialTarget = getActiveExecutionTarget(options.model, options.providerOverride);

    if (options.disableFallback) {
      if (!isProviderConfigured(initialTarget.providerId)) {
        throw buildMissingKeyError(initialTarget.providerId);
      }
      if (!isProviderEnabled(initialTarget.providerId)) {
        throw buildDisabledProviderError(initialTarget.providerId);
      }
    }

    const canCache =
      !options.bypassCache &&
      !options.imageBase64 &&
      (options.temperature ?? 0.35) <= 0.35 &&
      !env.isTest;
    const dedupKey = computeRequestDedupKey(
      'text',
      initialTarget.providerId,
      initialTarget.model,
      options,
    );

    if (canCache) {
      const hit = readShortResponseCache(dedupKey);
      if (hit) return hit;
    }

    const existingFlight = inFlightRequests.get(dedupKey) as Promise<AITextResult> | undefined;
    if (existingFlight && !options.bypassCache) {
      return existingFlight;
    }

    const taskPromise = this.executeWithFallback('text', initialTarget.providerId, options)
      .then((res) => {
        if (canCache) writeShortResponseCache(dedupKey, res);
        return res;
      })
      .finally(() => {
        inFlightRequests.delete(dedupKey);
      });

    if (!options.bypassCache) {
      inFlightRequests.set(dedupKey, taskPromise);
    }

    return taskPromise;
  }

  async generateStructured<T>(
    options: AIStructuredGenerationOptions<T>,
  ): Promise<AIStructuredResult<T>> {
    await refreshSystemAiConfigFromDb();
    const initialTarget = getActiveExecutionTarget(options.model, options.providerOverride);

    if (options.disableFallback) {
      if (!isProviderConfigured(initialTarget.providerId)) {
        throw buildMissingKeyError(initialTarget.providerId);
      }
      if (!isProviderEnabled(initialTarget.providerId)) {
        throw buildDisabledProviderError(initialTarget.providerId);
      }
    }

    const dedupKey = computeRequestDedupKey(
      'structured',
      initialTarget.providerId,
      initialTarget.model,
      options,
    );

    const existingFlight = inFlightRequests.get(dedupKey) as
      | Promise<AIStructuredResult<T>>
      | undefined;
    if (existingFlight && !options.bypassCache) {
      return existingFlight;
    }

    const taskPromise = this.executeStructuredWithFallback(
      initialTarget.providerId,
      options,
    ).finally(() => {
      inFlightRequests.delete(dedupKey);
    });

    if (!options.bypassCache) {
      inFlightRequests.set(dedupKey, taskPromise);
    }

    return taskPromise;
  }

  private async executeWithFallback(
    _mode: 'text',
    primaryId: AIProviderId,
    options: AITextGenerationOptions,
  ): Promise<AITextResult> {
    const chain = buildFallbackChain(primaryId, options);
    const errors: unknown[] = [];

    for (let i = 0; i < chain.length; i += 1) {
      const attempt = chain[i];
      if (!isProviderConfigured(attempt.providerId)) {
        errors.push(buildMissingKeyError(attempt.providerId));
        continue;
      }
      if (!isProviderEnabled(attempt.providerId)) {
        errors.push(buildDisabledProviderError(attempt.providerId));
        continue;
      }

      try {
        const res = await PROVIDERS_BY_ID[attempt.providerId].generateText({
          ...options,
          model: attempt.model,
          providerOverride: attempt.providerId,
        });
        return {
          ...res,
          text: sanitizeAiStudentFormatting(res.text),
          providerUsed: res.providerUsed ?? attempt.providerId,
        };
      } catch (err) {
        if (
          err instanceof AppError &&
          (err.code === 'PAID_MODEL_BLOCKED' || err.code === 'PAID_MODEL_BUDGET_EXCEEDED')
        ) {
          throw err;
        }
        errors.push(err);
        if (i + 1 < chain.length) {
          logger.warn(
            {
              failedProvider: attempt.providerId,
              nextProvider: chain[i + 1]?.providerId,
              reason: getUnknownErrorMessage(err),
            },
            'Primary AI provider failed; automatically failing over to next configured provider',
          );
        }
      }
    }

    const last = errors[errors.length - 1];
    if (last instanceof AppError) throw last;
    throw buildMissingKeyError(primaryId);
  }

  private async executeStructuredWithFallback<T>(
    primaryId: AIProviderId,
    options: AIStructuredGenerationOptions<T>,
  ): Promise<AIStructuredResult<T>> {
    const chain = buildFallbackChain(primaryId, options);
    const errors: unknown[] = [];

    for (let i = 0; i < chain.length; i += 1) {
      const attempt = chain[i];
      if (!isProviderConfigured(attempt.providerId)) {
        errors.push(buildMissingKeyError(attempt.providerId));
        continue;
      }
      if (!isProviderEnabled(attempt.providerId)) {
        errors.push(buildDisabledProviderError(attempt.providerId));
        continue;
      }

      try {
        const res = await PROVIDERS_BY_ID[attempt.providerId].generateStructured<T>({
          ...options,
          model: attempt.model,
          providerOverride: attempt.providerId,
        });
        return {
          ...res,
          data: sanitizeStructuredOutputStrings(res.data),
          providerUsed: res.providerUsed ?? attempt.providerId,
        };
      } catch (err) {
        if (
          err instanceof AppError &&
          (err.code === 'PAID_MODEL_BLOCKED' || err.code === 'PAID_MODEL_BUDGET_EXCEEDED')
        ) {
          throw err;
        }
        errors.push(err);
        if (i + 1 < chain.length) {
          logger.warn(
            {
              failedProvider: attempt.providerId,
              nextProvider: chain[i + 1]?.providerId,
              reason: getUnknownErrorMessage(err),
            },
            'Structured AI call failed; automatically failing over to next configured provider',
          );
        }
      }
    }

    const last = errors[errors.length - 1];
    if (last instanceof AppError) throw last;
    throw buildMissingKeyError(primaryId);
  }
}

export const aiProvider = new MultiAIRoutingProvider();

export async function probeOpenRouterKeyQuota(): Promise<AIOfficialQuotaSnapshot | null> {
  if (!isProviderConfigured('openrouter')) return null;
  const apiKey = env.ai.openrouterApiKey!.trim();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${env.ai.openrouterBaseUrl}/key`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      data?: {
        limit?: number | null;
        limit_remaining?: number | null;
        limit_reset?: string | null;
        is_free_tier?: boolean;
        free_model_daily_requests?: {
          used?: number;
          limit?: number;
          remaining?: number;
        };
      };
    };
    const d = json.data;
    if (!d) return null;
    return {
      remainingRequests: d.free_model_daily_requests?.remaining ?? null,
      limitRequests: d.free_model_daily_requests?.limit ?? null,
      remainingTokens: null,
      limitUsd: d.limit ?? null,
      remainingUsd: d.limit_remaining ?? null,
      freeModelRemainingRequests: d.free_model_daily_requests?.remaining ?? null,
      resetAt: d.limit_reset ?? null,
      sourceNote: 'Live OpenRouter /api/v1/key quota & daily free-model allowance.',
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function assertWithinDailyAIQuota(userId: string): Promise<void> {
  await refreshSystemAiConfigFromDb();
  const policy = getEffectivePolicySettings();

  const usedToday = await aiRepository.countDailyUsage(userId);
  if (usedToday >= policy.dailyUserRequestLimit) {
    throw new AppError(
      429,
      'RATE_LIMITED',
      `Daily AI request limit (${policy.dailyUserRequestLimit}) reached. Please try again tomorrow.`,
    );
  }

  const snap = await ensureFreshBudgetSnapshot();
  if (snap.requestsToday >= policy.globalDailyRequestLimit) {
    throw new AppError(
      429,
      'RATE_LIMITED',
      `Workspace daily AI limit (${policy.globalDailyRequestLimit} requests) reached.`,
    );
  }
}

export async function runLoggedAI<T>(
  params: {
    userId: string;
    feature: AIFeatureType;
    modelUsed?: string;
    provider?: AIProviderId;
  },
  fn: () => Promise<{
    result: T;
    modelUsed: string;
    providerUsed?: AIProviderId;
    inputTokens: number;
    outputTokens: number;
    latencyMs: number;
  }>,
): Promise<T> {
  await assertWithinDailyAIQuota(params.userId);

  const initialTarget = getActiveExecutionTarget(params.modelUsed, params.provider);

  try {
    const out = await fn();
    const loggedProvider: AIProviderId = out.providerUsed ?? initialTarget.providerId;
    const cost = estimateTokenCostUsd(
      loggedProvider,
      out.modelUsed,
      out.inputTokens,
      out.outputTokens,
    );

    if (budgetSnapshotCache.fetchedAtMs > 0) {
      budgetSnapshotCache.requestsToday += 1;
      budgetSnapshotCache.spendTodayUsd = Number(
        (budgetSnapshotCache.spendTodayUsd + cost).toFixed(6),
      );
      budgetSnapshotCache.spendThisMonthUsd = Number(
        (budgetSnapshotCache.spendThisMonthUsd + cost).toFixed(6),
      );
    }

    await aiRepository.logUsage({
      userId: params.userId,
      provider: loggedProvider,
      feature: params.feature,
      modelUsed: out.modelUsed,
      inputTokens: out.inputTokens,
      outputTokens: out.outputTokens,
      estimatedCostUsd: cost,
      latencyMs: out.latencyMs,
      status: AIUsageStatus.SUCCESS,
    });
    return out.result;
  } catch (error) {
    const message = getUnknownErrorMessage(error);
    const isUnconfigured =
      error instanceof AppError && error.code === 'AI_NOT_CONFIGURED';

    await aiRepository
      .logUsage({
        userId: params.userId,
        provider: initialTarget.providerId,
        feature: params.feature,
        modelUsed: initialTarget.model,
        inputTokens: 0,
        outputTokens: 0,
        latencyMs: 0,
        status: isUnconfigured ? AIUsageStatus.UNCONFIGURED : AIUsageStatus.ERROR,
        errorMessage: sanitizeProviderErrorMessage(message),
      })
      .catch(() => {
        // Logging failures should never hide actual provider error
      });

    throw error;
  }
}
