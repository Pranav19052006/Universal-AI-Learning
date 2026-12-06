import { aiRepository } from '../../repositories/ai.repository';
import { resourceRepository } from '../../repositories/resource.repository';
import { AppError } from '../../utils/AppError';
import { extractedContentService } from '../learning/extractedContentService';
import type { RetrievedChunkContext } from './promptTemplates';

const STOP_WORDS = new Set([
  'the',
  'is',
  'at',
  'which',
  'on',
  'and',
  'or',
  'of',
  'to',
  'in',
  'a',
  'an',
  'for',
  'with',
  'by',
  'as',
  'are',
  'was',
  'were',
  'be',
  'from',
  'that',
  'this',
  'it',
  'how',
  'what',
  'why',
  'when',
  'where',
  'who',
]);

function extractKeywords(text: string): string[] {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
  return Array.from(new Set(words)).slice(0, 40);
}

function splitIntoOverlappingChunks(
  text: string,
  targetChars = 1100,
  overlapChars = 160,
): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  if (cleaned.length <= targetChars) return [cleaned];

  const chunks: string[] = [];
  let start = 0;
  while (start < cleaned.length) {
    const end = Math.min(cleaned.length, start + targetChars);
    let sliceEnd = end;
    if (end < cleaned.length) {
      const lastSpace = cleaned.lastIndexOf(' ', end);
      if (lastSpace > start + targetChars * 0.6) {
        sliceEnd = lastSpace;
      }
    }
    const piece = cleaned.slice(start, sliceEnd).trim();
    if (piece) {
      chunks.push(piece);
    }
    if (sliceEnd >= cleaned.length) break;
    start = Math.max(start + 1, sliceEnd - overlapChars);
  }
  return chunks;
}

export class RetrievalService {
  /**
   * Ensures DocumentChunk rows exist for a user's resource by indexing Part 6 extracted_contents.
   */
  async ensureResourceIndexed(
    userId: string,
    resourceId: string,
  ): Promise<{ resourceTitle: string; chunkCount: number }> {
    const resource = await resourceRepository.findResourceByIdForUser(resourceId, userId);
    if (!resource) {
      throw new AppError(404, 'NOT_FOUND', 'Learning resource not found');
    }

    const existing = await aiRepository.getDocumentChunks(userId, [resourceId]);
    if (existing.length > 0) {
      return { resourceTitle: resource.title, chunkCount: existing.length };
    }

    const pages = await extractedContentService.getResourceContent(userId, resourceId);
    const preparedChunks: Array<{
      pageNumber: number;
      chunkIndex: number;
      contentText: string;
      tokenEstimate: number;
      keywordsJson: string[];
    }> = [];

    for (const page of pages) {
      const slices = splitIntoOverlappingChunks(page.contentText);
      slices.forEach((slice, idx) => {
        preparedChunks.push({
          pageNumber: page.pageNumber,
          chunkIndex: page.chunkIndex * 100 + idx,
          contentText: slice,
          tokenEstimate: Math.max(1, Math.ceil(slice.length / 4)),
          keywordsJson: extractKeywords(slice),
        });
      });
    }

    if (preparedChunks.length > 0) {
      await aiRepository.replaceDocumentChunks(userId, resourceId, preparedChunks);
    }

    return { resourceTitle: resource.title, chunkCount: preparedChunks.length };
  }

  /**
   * Retrieves the top-K relevant document chunks across one or more verified resources.
   */
  async retrieveRelevantChunks(params: {
    userId: string;
    resourceIds: string[];
    query: string;
    topK?: number;
  }): Promise<{
    chunks: RetrievedChunkContext[];
    resourceTitles: Map<string, string>;
    totalAvailableChunks: number;
  }> {
    const uniqueIds = Array.from(new Set(params.resourceIds.filter(Boolean)));
    const resourceTitles = new Map<string, string>();
    if (uniqueIds.length === 0) {
      return { chunks: [], resourceTitles, totalAvailableChunks: 0 };
    }

    for (const resourceId of uniqueIds) {
      const info = await this.ensureResourceIndexed(params.userId, resourceId);
      resourceTitles.set(resourceId, info.resourceTitle);
    }

    const allChunks = await aiRepository.getDocumentChunks(params.userId, uniqueIds);
    if (allChunks.length === 0) {
      return { chunks: [], resourceTitles, totalAvailableChunks: 0 };
    }

    const queryLower = params.query.toLowerCase().trim();
    const queryKeywords = extractKeywords(params.query);
    const topK = params.topK ?? 6;

    const scored = allChunks.map((chunk) => {
      const textLower = chunk.contentText.toLowerCase();
      let score = 0;

      if (queryLower.length >= 4 && textLower.includes(queryLower)) {
        score += 12;
      }

      const chunkKeywords = Array.isArray(chunk.keywordsJson)
        ? (chunk.keywordsJson as string[])
        : extractKeywords(chunk.contentText);
      const keywordSet = new Set(chunkKeywords);

      for (const kw of queryKeywords) {
        if (keywordSet.has(kw)) {
          score += 3;
        } else if (textLower.includes(kw)) {
          score += 1.5;
        }
      }

      return { chunk, score };
    });

    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.chunk.pageNumber !== b.chunk.pageNumber) {
        return a.chunk.pageNumber - b.chunk.pageNumber;
      }
      return a.chunk.chunkIndex - b.chunk.chunkIndex;
    });

    const selected = scored.slice(0, topK).map((entry) => ({
      resourceId: entry.chunk.resourceId,
      resourceTitle: resourceTitles.get(entry.chunk.resourceId) ?? 'Study Resource',
      pageNumber: entry.chunk.pageNumber,
      chunkIndex: entry.chunk.chunkIndex,
      contentText: entry.chunk.contentText,
    }));

    return {
      chunks: selected,
      resourceTitles,
      totalAvailableChunks: allChunks.length,
    };
  }

  /**
   * Retrieves chronologically ordered chunks across the entire span of a lecture
   * so long lectures preserve start-to-finish timestamps instead of only keyword top-K.
   */
  async retrieveOrderedLectureChunks(params: {
    userId: string;
    resourceId: string;
    maxChunks?: number;
  }): Promise<{
    chunks: RetrievedChunkContext[];
    resourceTitle: string;
    totalAvailableChunks: number;
  }> {
    const info = await this.ensureResourceIndexed(params.userId, params.resourceId);
    const allChunks = await aiRepository.getDocumentChunks(params.userId, [
      params.resourceId,
    ]);
    if (allChunks.length === 0) {
      return {
        chunks: [],
        resourceTitle: info.resourceTitle,
        totalAvailableChunks: 0,
      };
    }

    const limit = Math.max(4, params.maxChunks ?? 14);
    let picked = allChunks;
    if (allChunks.length > limit) {
      picked = [];
      for (let i = 0; i < limit; i += 1) {
        const idx = Math.min(
          allChunks.length - 1,
          Math.floor((i * (allChunks.length - 1)) / Math.max(1, limit - 1)),
        );
        const item = allChunks[idx];
        if (item && !picked.some((p) => p.id === item.id)) {
          picked.push(item);
        }
      }
    }

    return {
      chunks: picked.map((entry) => ({
        resourceId: entry.resourceId,
        resourceTitle: info.resourceTitle,
        pageNumber: entry.pageNumber,
        chunkIndex: entry.chunkIndex,
        contentText: entry.contentText,
      })),
      resourceTitle: info.resourceTitle,
      totalAvailableChunks: allChunks.length,
    };
  }
}

export const retrievalService = new RetrievalService();
