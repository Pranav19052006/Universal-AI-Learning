import type { ExtractedPageContentDTO } from '@universal-ai-learning/shared';
import { resourceRepository } from '../../repositories/resource.repository';
import { AppError } from '../../utils/AppError';

export interface AiReadyResourceContext {
  resourceId: string;
  title: string;
  resourceType: string;
  pages: Array<{
    pageNumber: number;
    sourceMethod: string;
    text: string;
  }>;
  combinedText: string;
  truncated: boolean;
}

/**
 * Part 7 Preparation Service (AI Learning Engine Handoff):
 * Provides clean, ownership-verified extracted document text organized by page
 * so Part 7 AI features (notes, mind maps, flashcards, Q&A, doubt solving)
 * reuse processed content without duplicating parsing or OCR logic.
 */
export class ExtractedContentService {
  async getResourceContent(
    userId: string,
    resourceId: string,
  ): Promise<ExtractedPageContentDTO[]> {
    const resource = await resourceRepository.findResourceByIdForUser(
      resourceId,
      userId,
    );
    if (!resource) {
      throw new AppError(404, 'NOT_FOUND', 'Learning resource not found');
    }

    const rows = await resourceRepository.getExtractedContents(
      resourceId,
      userId,
    );

    return rows.map((row) => ({
      id: row.id,
      pageNumber: row.pageNumber,
      chunkIndex: row.chunkIndex,
      sourceMethod: row.sourceMethod,
      contentText: row.contentText,
      wordCount: row.wordCount,
      charCount: row.charCount,
    }));
  }

  async getResourceContentForAI(
    userId: string,
    resourceId: string,
    maxChars = 24000,
  ): Promise<AiReadyResourceContext> {
    const resource = await resourceRepository.findResourceByIdForUser(
      resourceId,
      userId,
    );
    if (!resource) {
      throw new AppError(404, 'NOT_FOUND', 'Learning resource not found');
    }

    const rows = await resourceRepository.getExtractedContents(
      resourceId,
      userId,
    );

    let accumulated = '';
    let truncated = false;
    const pages: AiReadyResourceContext['pages'] = [];

    for (const row of rows) {
      const pageBlock = `[Page ${row.pageNumber}]\n${row.contentText}\n\n`;
      if (accumulated.length + pageBlock.length > maxChars) {
        truncated = true;
        break;
      }
      accumulated += pageBlock;
      pages.push({
        pageNumber: row.pageNumber,
        sourceMethod: row.sourceMethod,
        text: row.contentText,
      });
    }

    return {
      resourceId: resource.id,
      title: resource.title,
      resourceType: resource.resourceType,
      pages,
      combinedText: accumulated.trim(),
      truncated,
    };
  }
}

export const extractedContentService = new ExtractedContentService();
