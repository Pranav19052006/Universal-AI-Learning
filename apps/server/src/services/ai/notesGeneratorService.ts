import crypto from 'node:crypto';
import { AIFeatureType, AIUsageStatus, NoteOutputFormat } from '@prisma/client';
import type {
  GeneratedNoteDTO,
  NoteSection,
  TranscriptionWarningDTO,
  UncertainScientificTermDTO,
} from '@universal-ai-learning/shared';
import { env } from '../../config/env';
import { aiRepository, mapNoteDTO } from '../../repositories/ai.repository';
import { resourceRepository } from '../../repositories/resource.repository';
import { AppError } from '../../utils/AppError';
import { buildPaginationMeta } from '../../utils/apiResponse';
import {
  generatedNoteStructuredSchema,
  regeneratedSectionStructuredSchema,
} from '../../validators/ai.validator';
import { aiProvider, runLoggedAI } from './aiProvider';
import {
  buildNotesGenerationPrompt,
  buildRegenerateNoteSectionPrompt,
  type RetrievedChunkContext,
} from './promptTemplates';
import { retrievalService } from './retrievalService';

function assembleMarkdownFromSections(title: string, sections: NoteSection[]): string {
  const parts = [`# ${title}`];
  for (const section of sections) {
    const pageBadge =
      section.pageRefs.length > 0 ? ` *(Pages: ${section.pageRefs.join(', ')})*` : '';
    parts.push(`\n## ${section.heading}${pageBadge}\n\n${section.body}`);
  }
  return parts.join('\n').trim();
}

function buildUncertaintySectionIfAny(params: {
  uncertainTerms: UncertainScientificTermDTO[];
  warnings: TranscriptionWarningDTO[];
}): NoteSection | null {
  if (params.uncertainTerms.length === 0 && params.warnings.length === 0) {
    return null;
  }
  const lines: string[] = [];
  if (params.warnings.length > 0) {
    lines.push('**Transcription / Audio Quality Cautions:**');
    for (const w of params.warnings.slice(0, 8)) {
      lines.push(
        `- ${w.timestampLabel ? `[${w.timestampLabel}] ` : ''}(${w.category}) ${w.message}`,
      );
    }
  }
  if (params.uncertainTerms.length > 0) {
    lines.push('', '**Uncertain Scientific Terms (Verify in NCERT/Text):**');
    for (const t of params.uncertainTerms.slice(0, 12)) {
      lines.push(
        `- **${t.term}**${t.timestampLabel ? ` @ ${t.timestampLabel}` : ''} — ${t.reason} (${t.suggestedCheck})`,
      );
    }
  }
  return {
    id: 'transcription-cautions',
    heading: 'Transcription Cautions & Uncertain Scientific Terms',
    body: lines.join('\n'),
    sourceBacked: true,
    pageRefs: [],
  };
}

export class NotesGeneratorService {
  async generateNote(params: {
    userId: string;
    resourceId?: string | null;
    subjectId?: string | null;
    examId?: string | null;
    topicId?: string | null;
    title?: string;
    topicPrompt?: string;
    noteFormat: NoteOutputFormat;
    sourceScope?: string;
    preferredLanguage: string;
    forceRegenerate?: boolean;
  }): Promise<GeneratedNoteDTO> {
    if (!params.resourceId && !params.topicPrompt && !params.title) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Provide either a learning resource or a topic prompt to generate notes.',
      );
    }

    let chunks: RetrievedChunkContext[] = [];
    let resolvedTitle = params.title || params.topicPrompt || 'Study Notes';
    let transcriptHash: string | null = null;
    let uncertainSection: NoteSection | null = null;

    if (params.resourceId) {
      const [resourceRecord, ordered] = await Promise.all([
        resourceRepository.findResourceByIdForUser(params.resourceId, params.userId),
        retrievalService.retrieveOrderedLectureChunks({
          userId: params.userId,
          resourceId: params.resourceId,
          maxChunks: 14,
        }),
      ]);
      chunks = ordered.chunks;
      if (chunks.length === 0) {
        throw new AppError(
          422,
          'VALIDATION_ERROR',
          'Selected resource has no extracted text available yet. Please process the document or transcribe the lecture first.',
        );
      }
      if (!params.title && ordered.resourceTitle) {
        resolvedTitle = `${ordered.resourceTitle} — ${params.noteFormat.replace(/_/g, ' ')}`;
      }
      if (resourceRecord?.resourceTranscript) {
        const terms = Array.isArray(
          resourceRecord.resourceTranscript.uncertainTermsJson,
        )
          ? (resourceRecord.resourceTranscript
              .uncertainTermsJson as unknown as UncertainScientificTermDTO[])
          : [];
        const warns = Array.isArray(
          resourceRecord.resourceTranscript.transcriptionWarningsJson,
        )
          ? (resourceRecord.resourceTranscript
              .transcriptionWarningsJson as unknown as TranscriptionWarningDTO[])
          : [];
        uncertainSection = buildUncertaintySectionIfAny({
          uncertainTerms: terms,
          warnings: warns,
        });
      }
      transcriptHash = crypto
        .createHash('sha256')
        .update(chunks.map((c) => c.contentText).join('\n'))
        .digest('hex');
    }

    const cacheKey =
      transcriptHash && !params.topicPrompt
        ? crypto
            .createHash('sha256')
            .update(
              JSON.stringify({
                transcriptHash,
                outputKey: 'NOTE',
                noteFormat: params.noteFormat,
                lang: params.preferredLanguage.trim().toLowerCase(),
              }),
            )
            .digest('hex')
        : null;

    if (cacheKey && !params.forceRegenerate) {
      const cached = await aiRepository.findLectureStudyPackCache(cacheKey);
      if (cached && cached.payloadJson && typeof cached.payloadJson === 'object') {
        const cachedPayload = cached.payloadJson as {
          title?: string;
          sections?: NoteSection[];
        };
        if (cachedPayload.title && Array.isArray(cachedPayload.sections)) {
          await aiRepository
            .recordLectureStudyPackCacheHit(cacheKey)
            .catch(() => {});
          await aiRepository
            .logUsage({
              userId: params.userId,
              provider: 'cache',
              feature: AIFeatureType.NOTES,
              modelUsed: `cache:${cached.modelUsed}`,
              inputTokens: 0,
              outputTokens: 0,
              latencyMs: 1,
              status: AIUsageStatus.SUCCESS,
            })
            .catch(() => {});

          const sections = [...cachedPayload.sections];
          if (
            uncertainSection &&
            !sections.some((s) => s.id === 'transcription-cautions')
          ) {
            sections.push(uncertainSection);
          }
          const finalTitle = params.title || cachedPayload.title;
          const contentMarkdown = assembleMarkdownFromSections(finalTitle, sections);

          const createdFromCache = await aiRepository.createNote({
            userId: params.userId,
            resourceId: params.resourceId,
            subjectId: params.subjectId,
            examId: params.examId,
            topicId: params.topicId,
            title: finalTitle,
            noteFormat: params.noteFormat,
            sourceScope:
              params.sourceScope ?? (params.resourceId ? 'RESOURCE' : 'TOPIC_PROMPT'),
            contentMarkdown,
            sections,
            modelUsed: cached.modelUsed,
          });
          return mapNoteDTO(createdFromCache);
        }
      }
    }

    const { systemInstruction, prompt } = buildNotesGenerationPrompt({
      titleHint: resolvedTitle,
      topicPrompt: params.topicPrompt,
      noteFormat: params.noteFormat,
      preferredLanguage: params.preferredLanguage,
      chunks,
    });

    const structured = await runLoggedAI(
      { userId: params.userId, feature: AIFeatureType.NOTES },
      async () => {
        const out = await aiProvider.generateStructured({
          systemInstruction,
          prompt,
          schema: generatedNoteStructuredSchema,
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

    const finalTitle = params.title || structured.data.title || resolvedTitle;
    const sections: NoteSection[] = structured.data.sections.map((s) => ({
      id: s.id,
      heading: s.heading,
      body: s.body,
      sourceBacked: s.sourceBacked ?? Boolean(params.resourceId),
      pageRefs: s.pageRefs ?? [],
    }));
    if (uncertainSection) {
      sections.push(uncertainSection);
    }
    const contentMarkdown = assembleMarkdownFromSections(finalTitle, sections);

    if (cacheKey && transcriptHash) {
      await aiRepository
        .upsertLectureStudyPackCache({
          cacheKey,
          transcriptHash,
          outputKey: 'NOTE',
          noteFormat: params.noteFormat,
          language: params.preferredLanguage,
          modelUsed: structured.modelUsed,
          payloadJson: {
            title: finalTitle,
            sections,
          } as never,
        })
        .catch(() => {});
    }

    const created = await aiRepository.createNote({
      userId: params.userId,
      resourceId: params.resourceId,
      subjectId: params.subjectId,
      examId: params.examId,
      topicId: params.topicId,
      title: finalTitle,
      noteFormat: params.noteFormat,
      sourceScope: params.sourceScope ?? (params.resourceId ? 'RESOURCE' : 'TOPIC_PROMPT'),
      contentMarkdown,
      sections,
      modelUsed: structured.modelUsed,
    });

    return mapNoteDTO(created);
  }

  async listNotes(userId: string, page = 1, limit = 20) {
    const { items, total } = await aiRepository.listNotesForUser(userId, page, limit);
    return {
      items: items.map(mapNoteDTO),
      meta: buildPaginationMeta(page, limit, total),
    };
  }

  async getNote(userId: string, noteId: string): Promise<GeneratedNoteDTO> {
    const row = await aiRepository.findNoteForUser(noteId, userId);
    if (!row) {
      throw new AppError(404, 'NOT_FOUND', 'Generated note not found');
    }
    return mapNoteDTO(row);
  }

  async updateNote(
    userId: string,
    noteId: string,
    data: {
      title?: string;
      contentMarkdown?: string;
      sections?: NoteSection[];
    },
  ): Promise<GeneratedNoteDTO> {
    const existing = await aiRepository.findNoteForUser(noteId, userId);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Generated note not found');
    }

    const nextTitle = data.title ?? existing.title;
    const nextMarkdown =
      data.contentMarkdown ??
      (data.sections ? assembleMarkdownFromSections(nextTitle, data.sections) : existing.contentMarkdown);

    const updated = await aiRepository.updateNote(noteId, userId, {
      title: nextTitle,
      contentMarkdown: nextMarkdown,
      sections: data.sections,
    });
    if (!updated) {
      throw new AppError(404, 'NOT_FOUND', 'Generated note not found');
    }
    return mapNoteDTO(updated);
  }

  async regenerateSection(
    userId: string,
    noteId: string,
    sectionId: string,
    instruction?: string,
  ): Promise<GeneratedNoteDTO> {
    const existing = await aiRepository.findNoteForUser(noteId, userId);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Generated note not found');
    }
    const dto = mapNoteDTO(existing);
    const targetIndex = dto.sections.findIndex((s) => s.id === sectionId);
    if (targetIndex < 0) {
      throw new AppError(404, 'NOT_FOUND', 'Target note section not found');
    }
    const targetSection = dto.sections[targetIndex];

    const chunks = existing.resourceId
      ? (
          await retrievalService.retrieveRelevantChunks({
            userId,
            resourceIds: [existing.resourceId],
            query: `${targetSection.heading} ${instruction ?? ''}`,
            topK: 5,
          })
        ).chunks
      : [];

    const { systemInstruction, prompt } = buildRegenerateNoteSectionPrompt({
      noteTitle: existing.title,
      noteFormat: existing.noteFormat,
      sectionHeading: targetSection.heading,
      existingBody: targetSection.body,
      instruction,
      chunks,
    });

    const structured = await runLoggedAI(
      { userId, feature: AIFeatureType.NOTES },
      async () => {
        const out = await aiProvider.generateStructured({
          systemInstruction,
          prompt,
          schema: regeneratedSectionStructuredSchema,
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

    const nextSections = [...dto.sections];
    const regeneratedRefs = structured.data.pageRefs ?? [];
    nextSections[targetIndex] = {
      ...targetSection,
      heading: structured.data.heading,
      body: structured.data.body,
      pageRefs: regeneratedRefs.length > 0 ? regeneratedRefs : targetSection.pageRefs,
    };

    return this.updateNote(userId, noteId, {
      sections: nextSections,
    });
  }

  async deleteNote(userId: string, noteId: string): Promise<void> {
    const deleted = await aiRepository.deleteNote(noteId, userId);
    if (!deleted) {
      throw new AppError(404, 'NOT_FOUND', 'Generated note not found');
    }
  }
}

export const notesGeneratorService = new NotesGeneratorService();
