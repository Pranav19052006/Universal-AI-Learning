import {
  AIFeatureType,
  DifficultyLevel,
  FlashcardMasteryStatus,
} from '@prisma/client';
import type { FlashcardDTO, FlashcardDeckDTO } from '@universal-ai-learning/shared';
import { env } from '../../config/env';
import {
  aiRepository,
  mapFlashcardDTO,
  mapFlashcardDeckDTO,
} from '../../repositories/ai.repository';
import { AppError } from '../../utils/AppError';
import { buildPaginationMeta } from '../../utils/apiResponse';
import { flashcardsStructuredSchema } from '../../validators/ai.validator';
import { aiProvider, runLoggedAI } from './aiProvider';
import { buildFlashcardsPrompt, type RetrievedChunkContext } from './promptTemplates';
import { retrievalService } from './retrievalService';

export function computeSm2Schedule(params: {
  currentEaseFactor: number;
  currentIntervalDays: number;
  currentRepetitions: number;
  masteryStatus: FlashcardMasteryStatus;
  quality?: number;
}): {
  masteryStatus: FlashcardMasteryStatus;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: Date;
  lastReviewedAt: Date;
} {
  const now = new Date();
  if (params.masteryStatus === FlashcardMasteryStatus.NEW) {
    return {
      masteryStatus: FlashcardMasteryStatus.NEW,
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      nextReviewAt: now,
      lastReviewedAt: now,
    };
  }

  if (params.masteryStatus === FlashcardMasteryStatus.REVISION) {
    const nextReviewAt = new Date(now.getTime() + 4 * 60 * 60 * 1000);
    return {
      masteryStatus: FlashcardMasteryStatus.REVISION,
      easeFactor: Math.max(1.3, Number((params.currentEaseFactor - 0.15).toFixed(2))),
      intervalDays: 1,
      repetitions: 0,
      nextReviewAt,
      lastReviewedAt: now,
    };
  }

  // KNOWN -> advance SM-2 interval
  const q = Math.min(5, Math.max(3, params.quality ?? 4));
  const reps = params.currentRepetitions + 1;
  let intervalDays = 1;
  if (reps === 1) {
    intervalDays = 1;
  } else if (reps === 2) {
    intervalDays = 6;
  } else {
    intervalDays = Math.max(1, Math.round(params.currentIntervalDays * params.currentEaseFactor));
  }

  const efDelta = 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02);
  const nextEase = Math.max(1.3, Number((params.currentEaseFactor + efDelta).toFixed(2)));
  const nextReviewAt = new Date(now.getTime() + intervalDays * 24 * 60 * 60 * 1000);

  return {
    masteryStatus: FlashcardMasteryStatus.KNOWN,
    easeFactor: nextEase,
    intervalDays,
    repetitions: reps,
    nextReviewAt,
    lastReviewedAt: now,
  };
}

export class FlashcardService {
  async generateDeck(params: {
    userId: string;
    resourceId?: string | null;
    subjectId?: string | null;
    examId?: string | null;
    topicId?: string | null;
    title?: string;
    topicPrompt?: string;
    cardCount: number;
    difficulty: DifficultyLevel;
    preferredLanguage: string;
  }): Promise<FlashcardDeckDTO> {
    if (!params.resourceId && !params.topicPrompt && !params.title) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Provide a learning resource or topic prompt to generate flashcards.',
      );
    }

    let chunks: RetrievedChunkContext[] = [];
    let resolvedTitle = params.title || params.topicPrompt || 'Flashcard Deck';

    if (params.resourceId) {
      const retrieved = await retrievalService.retrieveRelevantChunks({
        userId: params.userId,
        resourceIds: [params.resourceId],
        query: params.topicPrompt || params.title || 'key facts definitions formulas',
        topK: 7,
      });
      chunks = retrieved.chunks;
      if (chunks.length === 0) {
        throw new AppError(
          422,
          'VALIDATION_ERROR',
          'Selected resource has no extracted text available yet. Please process the document first.',
        );
      }
      if (!params.title) {
        const resTitle = retrieved.resourceTitles.get(params.resourceId);
        if (resTitle) resolvedTitle = `${resTitle} — Flashcards`;
      }
    }

    const { systemInstruction, prompt } = buildFlashcardsPrompt({
      titleHint: resolvedTitle,
      topicPrompt: params.topicPrompt,
      cardCount: params.cardCount,
      difficulty: params.difficulty,
      preferredLanguage: params.preferredLanguage,
      chunks,
    });

    const structured = await runLoggedAI(
      { userId: params.userId, feature: AIFeatureType.FLASHCARDS },
      async () => {
        const out = await aiProvider.generateStructured({
          systemInstruction,
          prompt,
          schema: flashcardsStructuredSchema,
          temperature: 0.35,
        });
        return {
          result: out,
          providerUsed: out.providerUsed,
          modelUsed: out.modelUsed,
          inputTokens: out.inputTokens,
          outputTokens: out.outputTokens,
          latencyMs: out.latencyMs,
        };
      },
    );

    const created = await aiRepository.createFlashcardDeck({
      userId: params.userId,
      resourceId: params.resourceId,
      subjectId: params.subjectId,
      examId: params.examId,
      topicId: params.topicId,
      title: params.title || structured.data.title || resolvedTitle,
      description: structured.data.description ?? null,
      difficulty: params.difficulty,
      cards: structured.data.cards.map((c) => ({
        frontQuestion: c.frontQuestion,
        backAnswer: c.backAnswer,
        topicName: c.topicName ?? null,
        subjectName: c.subjectName ?? null,
        difficulty: c.difficulty ?? params.difficulty,
        explanation: c.explanation ?? null,
        sourceReference: c.sourceReference ?? null,
      })),
    });

    return mapFlashcardDeckDTO(created);
  }

  async listDecks(userId: string, page = 1, limit = 20) {
    const { items, total } = await aiRepository.listFlashcardDecksForUser(userId, page, limit);
    return {
      items: items.map(mapFlashcardDeckDTO),
      meta: buildPaginationMeta(page, limit, total),
    };
  }

  async getDeck(userId: string, deckId: string): Promise<FlashcardDeckDTO> {
    const row = await aiRepository.findFlashcardDeckForUser(deckId, userId);
    if (!row) {
      throw new AppError(404, 'NOT_FOUND', 'Flashcard deck not found');
    }
    return mapFlashcardDeckDTO(row);
  }

  async updateCardMastery(
    userId: string,
    cardId: string,
    masteryStatus: FlashcardMasteryStatus,
    quality?: number,
  ): Promise<FlashcardDTO> {
    const card = await aiRepository.findFlashcardForUser(cardId, userId);
    if (!card) {
      throw new AppError(404, 'NOT_FOUND', 'Flashcard not found');
    }

    const schedule = computeSm2Schedule({
      currentEaseFactor: card.easeFactor,
      currentIntervalDays: card.intervalDays,
      currentRepetitions: card.repetitions,
      masteryStatus,
      quality,
    });

    const updated = await aiRepository.updateFlashcardMastery(cardId, userId, schedule);
    if (!updated) {
      throw new AppError(404, 'NOT_FOUND', 'Flashcard not found');
    }
    return mapFlashcardDTO(updated);
  }

  async deleteDeck(userId: string, deckId: string): Promise<void> {
    const deleted = await aiRepository.deleteFlashcardDeck(deckId, userId);
    if (!deleted) {
      throw new AppError(404, 'NOT_FOUND', 'Flashcard deck not found');
    }
  }
}

export const flashcardService = new FlashcardService();
