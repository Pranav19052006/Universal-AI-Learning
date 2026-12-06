import { AIFeatureType } from '@prisma/client';
import type {
  AIProviderDescriptor,
  AIProviderId,
  AIStatusResponse,
  AIUsageDashboardDTO,
} from '@universal-ai-learning/shared';
import type { Request, Response } from 'express';
import { env } from '../config/env';
import { aiRepository } from '../repositories/ai.repository';
import {
  AI_PROVIDER_PRIORITY_ORDER,
  getProviderCatalog,
  getProviderReasoningModel,
  isProviderConfigured,
  isProviderEnabled,
  resolveSystemDefaultProvider,
} from '../services/ai/aiCatalog';
import {
  aiExecutionStorage,
  aiProvider,
  getActiveExecutionTarget,
  getProviderRuntimeHealth,
  probeOpenRouterKeyQuota,
  refreshSystemAiConfigFromDb,
  runLoggedAI,
} from '../services/ai/aiProvider';
import { aiTutorService } from '../services/ai/aiTutorService';
import { documentChatService } from '../services/ai/documentChatService';
import { flashcardService } from '../services/ai/flashcardService';
import { lectureStudyPackService } from '../services/ai/lectureStudyPackService';
import { mindMapService } from '../services/ai/mindMapService';
import { notesGeneratorService } from '../services/ai/notesGeneratorService';
import { quizGeneratorService } from '../services/ai/quizGeneratorService';
import { revisionAssistantService } from '../services/ai/revisionAssistantService';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';

function requireUserId(req: Request): string {
  const userId = req.auth?.userId;
  if (!userId) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return userId;
}

function getParamId(req: Request): string {
  const raw = req.params.id;
  if (Array.isArray(raw)) return raw[0] ?? '';
  return raw ?? '';
}

function buildProviderDescriptors(
  byProvider?: AIUsageDashboardDTO['byProvider'],
): AIProviderDescriptor[] {
  const catalog = getProviderCatalog();
  return AI_PROVIDER_PRIORITY_ORDER.map((id) => {
    const spec = catalog[id];
    const configured = isProviderConfigured(id);
    const enabled = isProviderEnabled(id);
    const runtime = getProviderRuntimeHealth(id);
    const lastSuccess =
      runtime.lastSuccessfulAt ?? byProvider?.[id]?.lastSuccessfulAt ?? null;
    const connectionStatus: AIProviderDescriptor['connectionStatus'] = !configured
      ? 'UNCONFIGURED'
      : !enabled
        ? 'DISABLED'
        : runtime.lastError
          ? 'ERROR'
          : 'CONNECTED';

    return {
      id,
      name: spec.name,
      shortName: spec.shortName,
      baseUrl: spec.baseUrl,
      configured,
      enabled,
      supportsVision: spec.supportsVision,
      defaultModel: spec.defaultModel,
      reasoningModel: spec.reasoningModel,
      models: spec.models,
      connectionStatus,
      lastSuccessfulAt: lastSuccess,
      lastCheckedAt: runtime.lastCheckedAt,
      lastError: runtime.lastError,
      officialRemainingQuota: runtime.officialRemainingQuota,
    };
  });
}

async function resolveStatusForUser(
  userId: string,
  overrideProvider?: AIProviderId,
  overrideModel?: string | null,
): Promise<AIStatusResponse> {
  await refreshSystemAiConfigFromDb();
  let usedToday = 0;
  let byProvider: AIUsageDashboardDTO['byProvider'] | undefined;
  let savedPref: { activeAiProvider: AIProviderId | null; activeAiModel: string | null } = {
    activeAiProvider: null,
    activeAiModel: null,
  };

  try {
    const [count, agg, pref] = await Promise.all([
      aiRepository.countDailyUsage(userId),
      aiRepository.getUsageAggregates(userId),
      aiRepository.getProviderPreference(userId),
    ]);
    usedToday = count;
    byProvider = agg.byProvider;
    savedPref = pref;
  } catch {
    usedToday = 0;
  }

  const ctx = aiExecutionStorage.getStore();
  const activeProvider: AIProviderId =
    overrideProvider ??
    ctx?.provider ??
    savedPref.activeAiProvider ??
    resolveSystemDefaultProvider();
  const catalog = getProviderCatalog();
  const activeModel =
    overrideModel ??
    ctx?.model ??
    savedPref.activeAiModel ??
    catalog[activeProvider].defaultModel;

  return {
    configured: isProviderConfigured(activeProvider),
    provider: activeProvider,
    activeProvider,
    activeModel,
    defaultModel: catalog[activeProvider].defaultModel,
    reasoningModel: getProviderReasoningModel(activeProvider),
    dailyLimit: env.ai.dailyRequestLimit,
    usedToday,
    providers: buildProviderDescriptors(byProvider),
  };
}

export async function aiStatusController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const data = await resolveStatusForUser(userId);
  sendSuccess(req, res, data);
}

export async function updateAiPreferencesController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const { provider, model } = req.body as {
    provider: AIProviderId;
    model?: string;
  };
  const catalog = getProviderCatalog();
  const spec = catalog[provider];
  const resolvedModel = model?.trim() || spec.defaultModel;

  try {
    await aiRepository.updateProviderPreference(userId, provider, resolvedModel);
  } catch (err) {
    if (!env.isTest || env.databaseUrl) {
      throw err;
    }
  }

  const data = await resolveStatusForUser(userId, provider, resolvedModel);
  sendSuccess(req, res, data, 200);
}

export async function aiUsageDashboardController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const [agg, status] = await Promise.all([
    aiRepository.getUsageAggregates(userId),
    resolveStatusForUser(userId),
  ]);

  const dashboard: AIUsageDashboardDTO = {
    activeProvider: status.activeProvider,
    activeModel: status.activeModel,
    providers: buildProviderDescriptors(agg.byProvider),
    daily: agg.daily,
    monthly: agg.monthly,
    allTime: agg.allTime,
    byProvider: agg.byProvider,
    neetTelemetry: agg.neetTelemetry,
    recentLogs: agg.recentLogs,
  };
  sendSuccess(req, res, dashboard, 200);
}

export async function testAiProviderController(req: Request, res: Response) {
  const userId = requireUserId(req);
  await refreshSystemAiConfigFromDb();
  const body = (req.body ?? {}) as { provider?: AIProviderId; model?: string };
  const target = getActiveExecutionTarget(body.model, body.provider);

  const out = await runLoggedAI(
    {
      userId,
      feature: AIFeatureType.TUTOR,
      provider: target.providerId,
      modelUsed: target.model,
    },
    async () => {
      const result = await aiProvider.generateText({
        providerOverride: target.providerId,
        model: target.model,
        systemInstruction: 'Reply concisely with OK.',
        prompt: 'Connection verification check. Reply with OK.',
        maxOutputTokens: 16,
        temperature: 0,
        bypassCache: true,
        disableFallback: true,
      });
      return {
        result,
        providerUsed: result.providerUsed,
        modelUsed: result.modelUsed,
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
        latencyMs: result.latencyMs,
      };
    },
  );

  const health = getProviderRuntimeHealth(out.providerUsed);
  const openRouterQuota =
    out.providerUsed === 'openrouter' ? await probeOpenRouterKeyQuota() : null;
  sendSuccess(
    req,
    res,
    {
      ok: true,
      provider: out.providerUsed,
      modelUsed: out.modelUsed,
      latencyMs: out.latencyMs,
      inputTokens: out.inputTokens,
      outputTokens: out.outputTokens,
      replyPreview: out.text.slice(0, 60),
      officialRemainingQuota: openRouterQuota ?? health.officialRemainingQuota,
    },
    200,
  );
}

// Tutor & Conversations
export async function tutorAskController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const conversation = await aiTutorService.askQuestion({
    userId,
    ...req.body,
  });
  sendSuccess(req, res, { conversation }, 201);
}

export async function listConversationsController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const query = req.query as unknown as {
    kind?: 'TUTOR' | 'DOCUMENT_CHAT';
    search?: string;
    savedOnly?: boolean;
    page: number;
    limit: number;
  };
  const result = await aiTutorService.listConversations({
    userId,
    kind: query.kind,
    search: query.search,
    savedOnly: query.savedOnly,
    page: Number(query.page) || 1,
    limit: Number(query.limit) || 20,
  });
  sendSuccess(req, res, result.items, 200, result.meta);
}

export async function getConversationController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const conversation = await aiTutorService.getConversation(userId, getParamId(req));
  sendSuccess(req, res, { conversation });
}

export async function toggleSavedConversationController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const conversation = await aiTutorService.toggleSavedConversation(
    userId,
    getParamId(req),
    req.body.isSaved,
  );
  sendSuccess(req, res, { conversation });
}

export async function bookmarkMessageController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const message = await aiTutorService.toggleBookmarkMessage(
    userId,
    getParamId(req),
    req.body.isBookmarked,
  );
  sendSuccess(req, res, { message });
}

export async function deleteConversationController(req: Request, res: Response) {
  const userId = requireUserId(req);
  await aiTutorService.deleteConversation(userId, getParamId(req));
  sendSuccess(req, res, { deleted: true });
}

// Notes
export async function generateNoteController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const note = await notesGeneratorService.generateNote({ userId, ...req.body });
  sendSuccess(req, res, { note }, 201);
}

export async function listNotesController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const result = await notesGeneratorService.listNotes(userId, page, limit);
  sendSuccess(req, res, result.items, 200, result.meta);
}

export async function getNoteController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const note = await notesGeneratorService.getNote(userId, getParamId(req));
  sendSuccess(req, res, { note });
}

export async function updateNoteController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const note = await notesGeneratorService.updateNote(userId, getParamId(req), req.body);
  sendSuccess(req, res, { note });
}

export async function regenerateNoteSectionController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const note = await notesGeneratorService.regenerateSection(
    userId,
    getParamId(req),
    req.body.sectionId,
    req.body.instruction,
  );
  sendSuccess(req, res, { note });
}

export async function deleteNoteController(req: Request, res: Response) {
  const userId = requireUserId(req);
  await notesGeneratorService.deleteNote(userId, getParamId(req));
  sendSuccess(req, res, { deleted: true });
}

// Mind Maps
export async function generateMindMapController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const mindMap = await mindMapService.generateMindMap({ userId, ...req.body });
  sendSuccess(req, res, { mindMap }, 201);
}

export async function listMindMapsController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const result = await mindMapService.listMindMaps(userId, page, limit);
  sendSuccess(req, res, result.items, 200, result.meta);
}

export async function getMindMapController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const mindMap = await mindMapService.getMindMap(userId, getParamId(req));
  sendSuccess(req, res, { mindMap });
}

export async function regenerateMindMapBranchController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const mindMap = await mindMapService.regenerateBranch(
    userId,
    getParamId(req),
    req.body.nodeId,
    req.body.instruction,
  );
  sendSuccess(req, res, { mindMap });
}

export async function deleteMindMapController(req: Request, res: Response) {
  const userId = requireUserId(req);
  await mindMapService.deleteMindMap(userId, getParamId(req));
  sendSuccess(req, res, { deleted: true });
}

// Flashcards
export async function generateFlashcardsController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const deck = await flashcardService.generateDeck({ userId, ...req.body });
  sendSuccess(req, res, { deck }, 201);
}

export async function listFlashcardDecksController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const result = await flashcardService.listDecks(userId, page, limit);
  sendSuccess(req, res, result.items, 200, result.meta);
}

export async function getFlashcardDeckController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const deck = await flashcardService.getDeck(userId, getParamId(req));
  sendSuccess(req, res, { deck });
}

export async function updateFlashcardMasteryController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const card = await flashcardService.updateCardMastery(
    userId,
    getParamId(req),
    req.body.masteryStatus,
    req.body.quality,
  );
  sendSuccess(req, res, { card });
}

export async function deleteFlashcardDeckController(req: Request, res: Response) {
  const userId = requireUserId(req);
  await flashcardService.deleteDeck(userId, getParamId(req));
  sendSuccess(req, res, { deleted: true });
}

// Quizzes
export async function generateQuizController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const quiz = await quizGeneratorService.generateQuiz({ userId, ...req.body });
  sendSuccess(req, res, { quiz }, 201);
}

export async function prepareWeeklyTestController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const quiz = await quizGeneratorService.prepareWeeklyTest({ userId, ...req.body });
  sendSuccess(req, res, { quiz }, 201);
}

export async function listQuizzesController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const result = await quizGeneratorService.listQuizzes(userId, page, limit);
  sendSuccess(req, res, result.items, 200, result.meta);
}

export async function getQuizController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const quiz = await quizGeneratorService.getQuiz(userId, getParamId(req));
  sendSuccess(req, res, { quiz });
}

export async function submitQuizController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const quiz = await quizGeneratorService.submitQuiz(
    userId,
    getParamId(req),
    req.body.answers,
  );
  sendSuccess(req, res, { quiz });
}

export async function deleteQuizController(req: Request, res: Response) {
  const userId = requireUserId(req);
  await quizGeneratorService.deleteQuiz(userId, getParamId(req));
  sendSuccess(req, res, { deleted: true });
}

// Document Chat (RAG)
export async function documentChatAskController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const result = await documentChatService.askDocuments({ userId, ...req.body });
  sendSuccess(req, res, result, 201);
}

export async function lectureStudyPackController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const pack = await lectureStudyPackService.generateStudyPack({
    userId,
    ...req.body,
  });
  sendSuccess(req, res, pack, 201);
}

// Revision Assistant
export async function listRevisionItemsController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const items = await revisionAssistantService.listItems(userId);
  sendSuccess(req, res, { items });
}

export async function generateRevisionPlanController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const items = await revisionAssistantService.generateRevisionPlan({
    userId,
    ...req.body,
  });
  sendSuccess(req, res, { items }, 201);
}

export async function updateRevisionItemStatusController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const item = await revisionAssistantService.updateItemStatus(
    userId,
    getParamId(req),
    req.body.status,
  );
  sendSuccess(req, res, { item });
}
