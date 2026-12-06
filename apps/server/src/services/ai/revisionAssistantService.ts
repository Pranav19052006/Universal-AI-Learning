import { AIFeatureType, RevisionItemStatus } from '@prisma/client';
import type { RevisionItemDTO } from '@universal-ai-learning/shared';
import { env } from '../../config/env';
import { aiRepository, mapRevisionItemDTO } from '../../repositories/ai.repository';
import { AppError } from '../../utils/AppError';
import { revisionSuggestionsStructuredSchema } from '../../validators/ai.validator';
import { aiProvider, runLoggedAI } from './aiProvider';
import {
  buildRevisionAssistantPrompt,
  type RetrievedChunkContext,
} from './promptTemplates';
import { retrievalService } from './retrievalService';

export class RevisionAssistantService {
  async listItems(userId: string): Promise<RevisionItemDTO[]> {
    const rows = await aiRepository.listRevisionItemsForUser(userId);
    return rows.map(mapRevisionItemDTO);
  }

  async generateRevisionPlan(params: {
    userId: string;
    resourceId?: string | null;
    subjectId?: string | null;
    topicId?: string | null;
    focusTopic?: string;
  }): Promise<RevisionItemDTO[]> {
    const signals = await aiRepository.getRevisionSignalsForUser(params.userId);
    const weakTopics = signals.revisionFlashcards
      .map((c) => c.topicName || c.frontQuestion.slice(0, 60))
      .slice(0, 8);
    const recentMistakes = signals.incorrectQuestions
      .map((q) => q.stem.slice(0, 90))
      .slice(0, 6);

    let chunks: RetrievedChunkContext[] = [];
    if (params.resourceId) {
      chunks = (
        await retrievalService.retrieveRelevantChunks({
          userId: params.userId,
          resourceIds: [params.resourceId],
          query: params.focusTopic || weakTopics.join(' ') || 'core concepts formulas summary',
          topK: 6,
        })
      ).chunks;
    }

    const { systemInstruction, prompt } = buildRevisionAssistantPrompt({
      focusTopic: params.focusTopic,
      weakTopics,
      recentMistakes,
      chunks,
    });

    const structured = await runLoggedAI(
      { userId: params.userId, feature: AIFeatureType.REVISION },
      async () => {
        const out = await aiProvider.generateStructured({
          systemInstruction,
          prompt,
          schema: revisionSuggestionsStructuredSchema,
          temperature: 0.3,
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

    const created = await aiRepository.createRevisionItems(
      params.userId,
      structured.data.items.map((item) => ({
        resourceId: params.resourceId ?? null,
        subjectId: params.subjectId ?? null,
        topicId: params.topicId ?? null,
        itemType: item.itemType ?? 'CONCEPT',
        title: item.title,
        summary: item.summary,
        sourceReference: item.sourceReference ?? null,
        priorityScore: item.priorityScore ?? 70,
      })),
    );

    return created.map(mapRevisionItemDTO);
  }

  async updateItemStatus(
    userId: string,
    itemId: string,
    status: RevisionItemStatus,
  ): Promise<RevisionItemDTO> {
    const updated = await aiRepository.updateRevisionItemStatus(itemId, userId, status);
    if (!updated) {
      throw new AppError(404, 'NOT_FOUND', 'Revision item not found');
    }
    return mapRevisionItemDTO(updated);
  }
}

export const revisionAssistantService = new RevisionAssistantService();
