import { AIFeatureType } from '@prisma/client';
import type { MindMapDTO, MindMapNode } from '@universal-ai-learning/shared';
import { env } from '../../config/env';
import { aiRepository, mapMindMapDTO } from '../../repositories/ai.repository';
import { AppError } from '../../utils/AppError';
import { buildPaginationMeta } from '../../utils/apiResponse';
import {
  mindMapNodeStructuredSchema,
  mindMapStructuredSchema,
} from '../../validators/ai.validator';
import { aiProvider, runLoggedAI } from './aiProvider';
import {
  buildMindMapBranchPrompt,
  buildMindMapPrompt,
  type RetrievedChunkContext,
} from './promptTemplates';
import { retrievalService } from './retrievalService';

function findNodeById(node: MindMapNode, targetId: string): MindMapNode | null {
  if (node.id === targetId) return node;
  for (const child of node.children ?? []) {
    const found = findNodeById(child, targetId);
    if (found) return found;
  }
  return null;
}

function replaceNodeInTree(
  node: MindMapNode,
  targetId: string,
  replacement: MindMapNode,
): MindMapNode {
  if (node.id === targetId) {
    return { ...replacement, id: targetId };
  }
  return {
    ...node,
    children: (node.children ?? []).map((child) =>
      replaceNodeInTree(child, targetId, replacement),
    ),
  };
}

export class MindMapService {
  async generateMindMap(params: {
    userId: string;
    resourceId?: string | null;
    subjectId?: string | null;
    examId?: string | null;
    topicId?: string | null;
    title?: string;
    topicPrompt?: string;
    maxDepth: number;
    preferredLanguage: string;
  }): Promise<MindMapDTO> {
    if (!params.resourceId && !params.topicPrompt && !params.title) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Provide a learning resource or topic prompt to generate a mind map.',
      );
    }

    let chunks: RetrievedChunkContext[] = [];
    let resolvedTitle = params.title || params.topicPrompt || 'Concept Mind Map';

    if (params.resourceId) {
      const retrieved = await retrievalService.retrieveRelevantChunks({
        userId: params.userId,
        resourceIds: [params.resourceId],
        query: params.topicPrompt || params.title || 'overview structure concepts',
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
        if (resTitle) resolvedTitle = `${resTitle} — Mind Map`;
      }
    }

    const { systemInstruction, prompt } = buildMindMapPrompt({
      titleHint: resolvedTitle,
      topicPrompt: params.topicPrompt,
      maxDepth: params.maxDepth,
      preferredLanguage: params.preferredLanguage,
      chunks,
    });

    const structured = await runLoggedAI(
      { userId: params.userId, feature: AIFeatureType.MIND_MAP },
      async () => {
        const out = await aiProvider.generateStructured({
          systemInstruction,
          prompt,
          schema: mindMapStructuredSchema,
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

    const created = await aiRepository.createMindMap({
      userId: params.userId,
      resourceId: params.resourceId,
      subjectId: params.subjectId,
      examId: params.examId,
      topicId: params.topicId,
      title: params.title || structured.data.title || resolvedTitle,
      rootNode: structured.data.rootNode,
      modelUsed: structured.modelUsed,
    });

    return mapMindMapDTO(created);
  }

  async listMindMaps(userId: string, page = 1, limit = 20) {
    const { items, total } = await aiRepository.listMindMapsForUser(userId, page, limit);
    return {
      items: items.map(mapMindMapDTO),
      meta: buildPaginationMeta(page, limit, total),
    };
  }

  async getMindMap(userId: string, mindMapId: string): Promise<MindMapDTO> {
    const row = await aiRepository.findMindMapForUser(mindMapId, userId);
    if (!row) {
      throw new AppError(404, 'NOT_FOUND', 'Mind map not found');
    }
    return mapMindMapDTO(row);
  }

  async regenerateBranch(
    userId: string,
    mindMapId: string,
    nodeId: string,
    instruction?: string,
  ): Promise<MindMapDTO> {
    const existing = await aiRepository.findMindMapForUser(mindMapId, userId);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Mind map not found');
    }

    const dto = mapMindMapDTO(existing);
    const targetNode = findNodeById(dto.rootNode, nodeId);
    if (!targetNode) {
      throw new AppError(404, 'NOT_FOUND', 'Target mind map branch node not found');
    }

    const chunks = existing.resourceId
      ? (
          await retrievalService.retrieveRelevantChunks({
            userId,
            resourceIds: [existing.resourceId],
            query: `${targetNode.label} ${instruction ?? ''}`,
            topK: 5,
          })
        ).chunks
      : [];

    const { systemInstruction, prompt } = buildMindMapBranchPrompt({
      mapTitle: existing.title,
      branchLabel: targetNode.label,
      branchSummary: targetNode.summary,
      instruction,
      chunks,
    });

    const structured = await runLoggedAI(
      { userId, feature: AIFeatureType.MIND_MAP },
      async () => {
        const out = await aiProvider.generateStructured({
          systemInstruction,
          prompt,
          schema: mindMapNodeStructuredSchema,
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

    const updatedRoot = replaceNodeInTree(dto.rootNode, nodeId, structured.data);
    const updated = await aiRepository.updateMindMapRoot(mindMapId, userId, updatedRoot);
    if (!updated) {
      throw new AppError(404, 'NOT_FOUND', 'Mind map not found');
    }
    return mapMindMapDTO(updated);
  }

  async deleteMindMap(userId: string, mindMapId: string): Promise<void> {
    const deleted = await aiRepository.deleteMindMap(mindMapId, userId);
    if (!deleted) {
      throw new AppError(404, 'NOT_FOUND', 'Mind map not found');
    }
  }
}

export const mindMapService = new MindMapService();
