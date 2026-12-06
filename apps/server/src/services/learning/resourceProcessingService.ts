import fs from 'node:fs/promises';
import { ProcessingJobStatus, ProcessingStatus } from '@prisma/client';
import { logger } from '../../config/logger';
import { resourceRepository } from '../../repositories/resource.repository';
import { resolveSafeResourcePath } from '../../utils/storageSecurity';
import { extractDocumentContent } from './documentExtractor';

/**
 * Asynchronous Document Processing Pipeline:
 * UPLOAD -> VALIDATE -> STORE -> EXTRACT TEXT -> OCR IF REQUIRED -> SAVE CONTENT -> COMPLETE
 */
export class ResourceProcessingService {
  enqueue(resourceId: string, userId: string, jobId: string): void {
    setImmediate(() => {
      void this.runJob(resourceId, userId, jobId);
    });
  }

  async runJob(
    resourceId: string,
    userId: string,
    jobId: string,
  ): Promise<void> {
    try {
      await resourceRepository.markJobState(jobId, resourceId, {
        jobStatus: ProcessingJobStatus.VALIDATING,
        stage: 'VALIDATE',
        resourceStatus: ProcessingStatus.PROCESSING,
        startedAt: new Date(),
        incrementAttempt: true,
        errorMessage: null,
      });

      const resource = await resourceRepository.findResourceByIdForUser(
        resourceId,
        userId,
      );
      if (!resource || !resource.files[0]) {
        throw new Error('Resource file metadata missing');
      }

      const fileRecord = resource.files[0];
      const absolutePath = resolveSafeResourcePath(fileRecord.storagePath);
      const fileBuffer = await fs.readFile(absolutePath);

      await resourceRepository.markJobState(jobId, resourceId, {
        jobStatus: ProcessingJobStatus.EXTRACTING,
        stage: 'EXTRACT_TEXT',
        resourceStatus: ProcessingStatus.PROCESSING,
      });

      const outcome = await extractDocumentContent(
        resource.resourceType,
        fileBuffer,
      );

      if (outcome.requiresManualOcrNotice && outcome.pages.length === 0) {
        await resourceRepository.markJobState(jobId, resourceId, {
          jobStatus: ProcessingJobStatus.OCR_REQUIRED,
          stage: 'OCR_IF_REQUIRED',
          resourceStatus: ProcessingStatus.FAILED,
          ocrUsed: outcome.ocrUsed,
          errorMessage: outcome.requiresManualOcrNotice,
          completedAt: new Date(),
        });
        return;
      }

      await resourceRepository.replaceExtractedContents(
        resourceId,
        userId,
        outcome.pages,
      );

      await resourceRepository.markJobState(jobId, resourceId, {
        jobStatus: ProcessingJobStatus.COMPLETED,
        stage: 'COMPLETE',
        resourceStatus: ProcessingStatus.INDEXED,
        ocrUsed: outcome.ocrUsed,
        errorMessage: null,
        completedAt: new Date(),
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Document extraction failed';
      logger.error(
        { err: error, resourceId, jobId },
        'Resource processing job failed',
      );
      await resourceRepository.markJobState(jobId, resourceId, {
        jobStatus: ProcessingJobStatus.FAILED,
        stage: 'FAILED',
        resourceStatus: ProcessingStatus.FAILED,
        errorMessage: message,
        completedAt: new Date(),
      });
    }
  }
}

export const resourceProcessingService = new ResourceProcessingService();
