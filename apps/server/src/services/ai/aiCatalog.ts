import {
  type AIModelOption,
  type AIProviderId,
} from '@universal-ai-learning/shared';
import { env } from '../../config/env';

export interface AIProviderCatalogEntry {
  id: AIProviderId;
  name: string;
  shortName: string;
  baseUrl: string;
  supportsJsonMode: boolean;
  supportsVision: boolean;
  models: AIModelOption[];
}

export const AI_PROVIDER_PRIORITY_ORDER: readonly AIProviderId[] = [
  'gemini',
  'groq',
  'openrouter',
] as const;

export const AI_PROVIDER_CATALOG: Record<AIProviderId, AIProviderCatalogEntry> = {
  gemini: {
    id: 'gemini',
    name: 'Google Gemini API',
    shortName: 'Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    supportsJsonMode: true,
    supportsVision: true,
    models: [
      {
        id: 'gemini-3.5-flash',
        label: 'Gemini 3.5 Flash (Default Free)',
        tier: 'fast',
        contextWindow: 1048576,
        isFreeTier: true,
        supportsVision: true,
        inputCostPer1MUsd: 0,
        outputCostPer1MUsd: 0,
        notes: 'Verified live fast multimodal model on Gemini v1beta.',
      },
      {
        id: 'gemini-3.8-flash',
        label: 'Gemini 3.8 Flash (Reasoning)',
        tier: 'reasoning',
        contextWindow: 1048576,
        isFreeTier: true,
        supportsVision: true,
        inputCostPer1MUsd: 0,
        outputCostPer1MUsd: 0,
        notes: 'Verified live latest Flash model for multi-step STEM reasoning.',
      },
      {
        id: 'gemini-3.7-flash',
        label: 'Gemini 3.7 Flash',
        tier: 'balanced',
        contextWindow: 1048576,
        isFreeTier: true,
        supportsVision: true,
        inputCostPer1MUsd: 0,
        outputCostPer1MUsd: 0,
      },
      {
        id: 'gemini-flash-lite-latest',
        label: 'Gemini Flash-Lite Latest (Ultra Fast)',
        tier: 'fast',
        contextWindow: 1048576,
        isFreeTier: true,
        supportsVision: true,
        inputCostPer1MUsd: 0,
        outputCostPer1MUsd: 0,
      },
      {
        id: 'gemini-3-flash-preview',
        label: 'Gemini 3 Flash Preview',
        tier: 'fast',
        contextWindow: 1048576,
        isFreeTier: true,
        supportsVision: true,
        inputCostPer1MUsd: 0,
        outputCostPer1MUsd: 0,
      },
      {
        id: 'gemini-3.1-pro-preview',
        label: 'Gemini 3.1 Pro Preview (Paid / Strict Quota)',
        tier: 'reasoning',
        contextWindow: 1048576,
        isFreeTier: false,
        supportsVision: true,
        inputCostPer1MUsd: 2.0,
        outputCostPer1MUsd: 12.0,
        notes: 'Requires billing or paid-model policy allowance.',
      },
    ],
  },
  groq: {
    id: 'groq',
    name: 'Groq API',
    shortName: 'Groq',
    baseUrl: env.ai.groqBaseUrl,
    supportsJsonMode: true,
    supportsVision: false,
    models: [
      {
        id: 'qwen/qwen3.8-27b',
        label: 'Qwen 3.8 27B (Groq LPU Default)',
        tier: 'fast',
        contextWindow: 131072,
        isFreeTier: true,
        supportsVision: false,
        inputCostPer1MUsd: 0,
        outputCostPer1MUsd: 0,
        notes: 'Verified live on Groq with strict JSON support and LPU speed.',
      },
      {
        id: 'openai/gpt-oss-120b',
        label: 'GPT-OSS 120B (Groq LPU Reasoning)',
        tier: 'reasoning',
        contextWindow: 131072,
        isFreeTier: true,
        supportsVision: false,
        inputCostPer1MUsd: 0,
        outputCostPer1MUsd: 0,
        notes: 'Verified live open-weight 120B reasoning model on Groq.',
      },
      {
        id: 'openai/gpt-oss-20b',
        label: 'GPT-OSS 20B (Groq LPU Fast)',
        tier: 'fast',
        contextWindow: 131072,
        isFreeTier: true,
        supportsVision: false,
        inputCostPer1MUsd: 0,
        outputCostPer1MUsd: 0,
      },
    ],
  },
  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter API',
    shortName: 'OpenRouter',
    baseUrl: env.ai.openrouterBaseUrl,
    supportsJsonMode: true,
    supportsVision: true,
    models: [
      {
        id: 'openrouter/free',
        label: 'OpenRouter Free Auto Router ($0)',
        tier: 'fast',
        contextWindow: 262144,
        isFreeTier: true,
        supportsVision: true,
        inputCostPer1MUsd: 0,
        outputCostPer1MUsd: 0,
        notes: 'Automatically routes across live zero-cost upstream models.',
      },
      {
        id: 'google/gemma-4-31b-it:free',
        label: 'Gemma 4 31B Instruct (:free)',
        tier: 'reasoning',
        contextWindow: 262144,
        isFreeTier: true,
        supportsVision: false,
        inputCostPer1MUsd: 0,
        outputCostPer1MUsd: 0,
      },
      {
        id: 'baidu/ernie-5.5-flash-preview:free',
        label: 'ERNIE 5.5 Flash Preview (:free)',
        tier: 'balanced',
        contextWindow: 1024000,
        isFreeTier: true,
        supportsVision: false,
        inputCostPer1MUsd: 0,
        outputCostPer1MUsd: 0,
      },
      {
        id: 'particle-ai/particle-1:free',
        label: 'Particle 1 Multimodal (:free)',
        tier: 'balanced',
        contextWindow: 1048576,
        isFreeTier: true,
        supportsVision: true,
        inputCostPer1MUsd: 0,
        outputCostPer1MUsd: 0,
      },
      {
        id: 'qwen/qwen3.7-flash',
        label: 'Qwen 3.7 Flash (Paid Tier)',
        tier: 'balanced',
        contextWindow: 1000000,
        isFreeTier: false,
        supportsVision: true,
        inputCostPer1MUsd: 0.03,
        outputCostPer1MUsd: 0.13,
        notes: 'Paid OpenRouter model — blocked unless paid models & budget allow.',
      },
      {
        id: 'qwen/qwen3.8-max-0902',
        label: 'Qwen 3.8 Max (Paid Flagship)',
        tier: 'reasoning',
        contextWindow: 1000000,
        isFreeTier: false,
        supportsVision: true,
        inputCostPer1MUsd: 2.0,
        outputCostPer1MUsd: 6.0,
        notes: 'Paid OpenRouter model — blocked unless paid models & budget allow.',
      },
    ],
  },
};

export interface RuntimeAISystemSettings {
  defaultProvider?: AIProviderId;
  allowPaidModels?: boolean;
  dailyUserRequestLimit?: number;
  globalDailyRequestLimit?: number;
  dailyBudgetUsd?: number;
  monthlyBudgetUsd?: number;
  enabled: Record<AIProviderId, boolean>;
  defaultModelOverrides: Partial<Record<AIProviderId, string>>;
  reasoningModelOverrides: Partial<Record<AIProviderId, string>>;
}

const runtimeSettings: RuntimeAISystemSettings = {
  enabled: {
    gemini: true,
    groq: true,
    openrouter: true,
  },
  defaultModelOverrides: {},
  reasoningModelOverrides: {},
};

export function syncRuntimeAISettings(next: {
  defaultProvider?: AIProviderId | null;
  allowPaidModels?: boolean | null;
  dailyUserRequestLimit?: number | null;
  globalDailyRequestLimit?: number | null;
  dailyBudgetUsd?: number | null;
  monthlyBudgetUsd?: number | null;
  geminiEnabled?: boolean | null;
  groqEnabled?: boolean | null;
  openrouterEnabled?: boolean | null;
  geminiDefaultModel?: string | null;
  geminiReasoningModel?: string | null;
  groqDefaultModel?: string | null;
  groqReasoningModel?: string | null;
  openrouterDefaultModel?: string | null;
  openrouterReasoningModel?: string | null;
}): void {
  if (
    next.defaultProvider === 'gemini' ||
    next.defaultProvider === 'groq' ||
    next.defaultProvider === 'openrouter'
  ) {
    runtimeSettings.defaultProvider = next.defaultProvider;
  }
  if (typeof next.allowPaidModels === 'boolean') {
    runtimeSettings.allowPaidModels = next.allowPaidModels;
  }
  if (typeof next.dailyUserRequestLimit === 'number' && next.dailyUserRequestLimit > 0) {
    runtimeSettings.dailyUserRequestLimit = next.dailyUserRequestLimit;
  }
  if (typeof next.globalDailyRequestLimit === 'number' && next.globalDailyRequestLimit > 0) {
    runtimeSettings.globalDailyRequestLimit = next.globalDailyRequestLimit;
  }
  if (typeof next.dailyBudgetUsd === 'number' && next.dailyBudgetUsd >= 0) {
    runtimeSettings.dailyBudgetUsd = next.dailyBudgetUsd;
  }
  if (typeof next.monthlyBudgetUsd === 'number' && next.monthlyBudgetUsd >= 0) {
    runtimeSettings.monthlyBudgetUsd = next.monthlyBudgetUsd;
  }
  if (typeof next.geminiEnabled === 'boolean') {
    runtimeSettings.enabled.gemini = next.geminiEnabled;
  }
  if (typeof next.groqEnabled === 'boolean') {
    runtimeSettings.enabled.groq = next.groqEnabled;
  }
  if (typeof next.openrouterEnabled === 'boolean') {
    runtimeSettings.enabled.openrouter = next.openrouterEnabled;
  }

  runtimeSettings.defaultModelOverrides.gemini = next.geminiDefaultModel?.trim() || undefined;
  runtimeSettings.reasoningModelOverrides.gemini = next.geminiReasoningModel?.trim() || undefined;
  runtimeSettings.defaultModelOverrides.groq = next.groqDefaultModel?.trim() || undefined;
  runtimeSettings.reasoningModelOverrides.groq = next.groqReasoningModel?.trim() || undefined;
  runtimeSettings.defaultModelOverrides.openrouter =
    next.openrouterDefaultModel?.trim() || undefined;
  runtimeSettings.reasoningModelOverrides.openrouter =
    next.openrouterReasoningModel?.trim() || undefined;
}

export function resetRuntimeAISettingsForTests(): void {
  runtimeSettings.defaultProvider = undefined;
  runtimeSettings.allowPaidModels = undefined;
  runtimeSettings.dailyUserRequestLimit = undefined;
  runtimeSettings.globalDailyRequestLimit = undefined;
  runtimeSettings.dailyBudgetUsd = undefined;
  runtimeSettings.monthlyBudgetUsd = undefined;
  runtimeSettings.enabled = {
    gemini: true,
    groq: true,
    openrouter: true,
  };
  runtimeSettings.defaultModelOverrides = {};
  runtimeSettings.reasoningModelOverrides = {};
}

export function getEffectivePolicySettings() {
  return {
    allowPaidModels: runtimeSettings.allowPaidModels ?? env.ai.allowPaidModels,
    dailyUserRequestLimit:
      runtimeSettings.dailyUserRequestLimit ?? env.ai.dailyRequestLimit,
    globalDailyRequestLimit:
      runtimeSettings.globalDailyRequestLimit ?? env.ai.globalDailyRequestLimit,
    dailyBudgetUsd: runtimeSettings.dailyBudgetUsd ?? env.ai.dailyBudgetUsd,
    monthlyBudgetUsd: runtimeSettings.monthlyBudgetUsd ?? env.ai.monthlyBudgetUsd,
    enabled: { ...runtimeSettings.enabled },
  };
}

function isNonEmptyValidKey(raw?: string): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (/^(replace|your[_-]|placeholder|changeme|example)/i.test(trimmed)) {
    return false;
  }
  return trimmed.length >= 10;
}

export function isProviderConfigured(providerId: AIProviderId): boolean {
  switch (providerId) {
    case 'gemini':
      return isNonEmptyValidKey(env.ai.geminiApiKey);
    case 'groq':
      return isNonEmptyValidKey(env.ai.groqApiKey);
    case 'openrouter':
      return isNonEmptyValidKey(env.ai.openrouterApiKey);
  }
}

export function isProviderEnabled(providerId: AIProviderId): boolean {
  return runtimeSettings.enabled[providerId] !== false;
}

export function isProviderAvailable(providerId: AIProviderId): boolean {
  return isProviderConfigured(providerId) && isProviderEnabled(providerId);
}

export function getProviderDefaultModel(providerId: AIProviderId): string {
  const override = runtimeSettings.defaultModelOverrides[providerId];
  if (override) return override;
  switch (providerId) {
    case 'gemini':
      return env.ai.defaultModel;
    case 'groq':
      return env.ai.groqDefaultModel;
    case 'openrouter':
      return env.ai.openrouterDefaultModel;
  }
}

export function getProviderReasoningModel(providerId: AIProviderId): string {
  const override = runtimeSettings.reasoningModelOverrides[providerId];
  if (override) return override;
  switch (providerId) {
    case 'gemini':
      return env.ai.reasoningModel;
    case 'groq':
      return env.ai.groqReasoningModel;
    case 'openrouter':
      return env.ai.openrouterReasoningModel;
  }
}

export function resolveSystemDefaultProvider(): AIProviderId {
  const candidate = runtimeSettings.defaultProvider ?? env.ai.defaultProvider;
  if (candidate && isProviderAvailable(candidate)) {
    return candidate;
  }
  for (const id of AI_PROVIDER_PRIORITY_ORDER) {
    if (isProviderAvailable(id)) {
      return id;
    }
  }
  return candidate ?? 'gemini';
}

export function isModelValidForProvider(providerId: AIProviderId, modelId: string): boolean {
  return AI_PROVIDER_CATALOG[providerId].models.some((m) => m.id === modelId);
}

export function getModelOption(
  providerId: AIProviderId,
  modelId: string,
): AIModelOption | undefined {
  return AI_PROVIDER_CATALOG[providerId].models.find((m) => m.id === modelId);
}

export function isModelFreeTier(providerId: AIProviderId, modelId: string): boolean {
  const match = getModelOption(providerId, modelId);
  if (match) {
    if (typeof match.isFreeTier === 'boolean') return match.isFreeTier;
    return match.inputCostPer1MUsd === 0 && match.outputCostPer1MUsd === 0;
  }
  // OpenRouter :free suffix or router
  if (providerId === 'openrouter') {
    return modelId === 'openrouter/free' || modelId.endsWith(':free');
  }
  // Default configured models on Gemini / Groq are free-tier unless matched as paid in catalog
  if (providerId === 'gemini') {
    return !modelId.toLowerCase().includes('-pro');
  }
  return true;
}

export function providerSupportsVision(providerId: AIProviderId, modelId?: string): boolean {
  if (modelId) {
    const m = getModelOption(providerId, modelId);
    if (m && typeof m.supportsVision === 'boolean') return m.supportsVision;
  }
  return AI_PROVIDER_CATALOG[providerId].supportsVision;
}

export function estimateTokenCostUsd(
  providerId: AIProviderId,
  modelId: string,
  inputTokens: number,
  outputTokens: number,
): number {
  const entry = getModelOption(providerId, modelId);
  if (!entry) return 0;
  const cost =
    (Math.max(0, inputTokens) / 1_000_000) * entry.inputCostPer1MUsd +
    (Math.max(0, outputTokens) / 1_000_000) * entry.outputCostPer1MUsd;
  return Number(cost.toFixed(6));
}

export function normalizeAIProviderId(raw?: string | null): AIProviderId | null {
  const normalized = raw?.trim().toLowerCase();
  if (normalized === 'gemini' || normalized === 'groq' || normalized === 'openrouter') {
    return normalized;
  }
  return null;
}

export function listProviderDefaultModelsMap(): Record<AIProviderId, string> {
  return {
    gemini: getProviderDefaultModel('gemini'),
    groq: getProviderDefaultModel('groq'),
    openrouter: getProviderDefaultModel('openrouter'),
  };
}

export function getProviderCatalog(): Record<
  AIProviderId,
  AIProviderCatalogEntry & {
    defaultModel: string;
    reasoningModel: string;
  }
> {
  return {
    gemini: {
      ...AI_PROVIDER_CATALOG.gemini,
      defaultModel: getProviderDefaultModel('gemini'),
      reasoningModel: getProviderReasoningModel('gemini'),
    },
    groq: {
      ...AI_PROVIDER_CATALOG.groq,
      defaultModel: getProviderDefaultModel('groq'),
      reasoningModel: getProviderReasoningModel('groq'),
    },
    openrouter: {
      ...AI_PROVIDER_CATALOG.openrouter,
      defaultModel: getProviderDefaultModel('openrouter'),
      reasoningModel: getProviderReasoningModel('openrouter'),
    },
  };
}
