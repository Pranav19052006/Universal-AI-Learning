import {
  AIFeatureType,
  AIMessageRole,
  ConversationKind,
  ExplanationLevel,
  ExplanationStyle,
  LearnerCategory,
} from '@prisma/client';
import type { AICitation, AIConversationDTO } from '@universal-ai-learning/shared';
import { env } from '../../config/env';
import { aiRepository, mapConversationDTO } from '../../repositories/ai.repository';
import { AppError } from '../../utils/AppError';
import { ragAnswerStructuredSchema } from '../../validators/ai.validator';
import { aiProvider, runLoggedAI } from './aiProvider';
import { buildDocumentChatRagPrompt } from './promptTemplates';
import { retrievalService } from './retrievalService';

export class DocumentChatService {
  async askDocuments(params: {
    userId: string;
    conversationId?: string | null;
    resourceIds: string[];
    question: string;
    preferredLanguage: string;
  }): Promise<{ conversation: AIConversationDTO; insufficientSource: boolean }> {
    let conversation = params.conversationId
      ? await aiRepository.findConversationForUser(params.conversationId, params.userId)
      : null;

    if (params.conversationId && !conversation) {
      throw new AppError(404, 'NOT_FOUND', 'Document chat conversation not found');
    }

    const retrieved = await retrievalService.retrieveRelevantChunks({
      userId: params.userId,
      resourceIds: params.resourceIds,
      query: params.question,
      topK: 8,
    });

    if (!conversation) {
      const firstTitle =
        retrieved.resourceTitles.get(params.resourceIds[0]) ?? 'Document Chat';
      conversation = await aiRepository.createConversation({
        userId: params.userId,
        title: `${firstTitle} — Document Q&A`.slice(0, 200),
        conversationKind: ConversationKind.DOCUMENT_CHAT,
        resourceId: params.resourceIds[0] ?? null,
        explanationLevel: ExplanationLevel.EXAM_FOCUSED,
        learningCategory: LearnerCategory.COMPETITIVE,
        explanationStyle: ExplanationStyle.STEP_BY_STEP,
        preferredLanguage: params.preferredLanguage,
        isSaved: true,
      });
    }

    if (retrieved.chunks.length === 0) {
      const honestMessage =
        'The selected learning resources do not have extracted text available yet. Please process the documents or upload readable text first before asking document-grounded questions.';
      const updated = await aiRepository.appendMessagesToConversation({
        conversationId: conversation.id,
        userId: params.userId,
        messages: [
          { role: AIMessageRole.USER, content: params.question },
          {
            role: AIMessageRole.ASSISTANT,
            content: honestMessage,
            citations: [],
            modelUsed: null,
          },
        ],
      });
      return { conversation: mapConversationDTO(updated), insufficientSource: true };
    }

    const history = (conversation.messages ?? []).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const { systemInstruction, prompt } = buildDocumentChatRagPrompt({
      question: params.question,
      history,
      preferredLanguage: params.preferredLanguage,
      chunks: retrieved.chunks,
    });

    const structured = await runLoggedAI(
      { userId: params.userId, feature: AIFeatureType.DOCUMENT_CHAT },
      async () => {
        const out = await aiProvider.generateStructured({
          systemInstruction,
          prompt,
          schema: ragAnswerStructuredSchema,
          temperature: 0.2,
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

    const allowedResourceIds = new Set(retrieved.chunks.map((c) => c.resourceId));
    const verifiedCitations: AICitation[] = (structured.data.citations ?? [])
      .filter((c) => allowedResourceIds.has(c.resourceId))
      .map((c) => ({
        resourceId: c.resourceId,
        resourceTitle: retrieved.resourceTitles.get(c.resourceId) ?? c.resourceTitle,
        pageNumber: c.pageNumber,
        snippet: c.snippet,
      }));

    const isInsufficient = Boolean(structured.data.insufficientSource);
    const finalCitations: AICitation[] =
      verifiedCitations.length > 0 || isInsufficient
        ? verifiedCitations
        : retrieved.chunks.slice(0, 2).map((c) => ({
            resourceId: c.resourceId,
            resourceTitle: c.resourceTitle,
            pageNumber: c.pageNumber,
            snippet: c.contentText.slice(0, 200),
          }));

    const updated = await aiRepository.appendMessagesToConversation({
      conversationId: conversation.id,
      userId: params.userId,
      messages: [
        { role: AIMessageRole.USER, content: params.question },
        {
          role: AIMessageRole.ASSISTANT,
          content: structured.data.answer,
          citations: finalCitations,
          modelUsed: structured.modelUsed,
          inputTokens: structured.inputTokens,
          outputTokens: structured.outputTokens,
        },
      ],
    });

    return {
      conversation: mapConversationDTO(updated),
      insufficientSource: isInsufficient,
    };
  }
}

export const documentChatService = new DocumentChatService();
