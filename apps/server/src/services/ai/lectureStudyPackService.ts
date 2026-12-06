import crypto from 'node:crypto';
import {
  AIFeatureType,
  AIQuizQuestionType,
  AIUsageStatus,
  DifficultyLevel,
  NoteOutputFormat,
} from '@prisma/client';
import type {
  FlashcardDeckDTO,
  GeneratedQuizDTO,
  LectureStudyPackItemResultDTO,
  LectureStudyPackOutputKey,
  LectureStudyPackResponseDTO,
  MindMapDTO,
  MindMapNode,
  TranscriptionWarningDTO,
  UncertainScientificTermDTO,
} from '@universal-ai-learning/shared';
import { env } from '../../config/env';
import {
  aiRepository,
  mapFlashcardDeckDTO,
  mapGeneratedQuizDTO,
  mapMindMapDTO,
} from '../../repositories/ai.repository';
import { resourceRepository } from '../../repositories/resource.repository';
import { AppError } from '../../utils/AppError';
import {
  flashcardsStructuredSchema,
  mindMapStructuredSchema,
  quizStructuredSchema,
} from '../../validators/ai.validator';
import { aiProvider, runLoggedAI } from './aiProvider';
import { notesGeneratorService } from './notesGeneratorService';
import {
  buildFlashcardsPrompt,
  buildMindMapPrompt,
  buildQuizPrompt,
} from './promptTemplates';
import { retrievalService } from './retrievalService';

const NOTE_OUTPUT_FORMAT_MAP: Partial<
  Record<LectureStudyPackOutputKey, NoteOutputFormat>
> = {
  DETAILED_NOTES: NoteOutputFormat.DETAILED,
  SHORT_NOTES: NoteOutputFormat.VERY_SHORT,
  REVISION_NOTES: NoteOutputFormat.LAST_MINUTE_REVISION,
  FORMULA_SHEET: NoteOutputFormat.FORMULA_SHEET,
  DEFINITIONS: NoteOutputFormat.IMPORTANT_DEFINITIONS,
};

export class LectureStudyPackService {
  async generateStudyPack(params: {
    userId: string;
    resourceId: string;
    outputs: LectureStudyPackOutputKey[];
    preferredLanguage: string;
    forceRegenerate?: boolean;
  }): Promise<LectureStudyPackResponseDTO> {
    const resource = await resourceRepository.findResourceByIdForUser(
      params.resourceId,
      params.userId,
    );
    if (!resource) {
      throw new AppError(404, 'NOT_FOUND', 'Learning resource not found');
    }

    const ordered = await retrievalService.retrieveOrderedLectureChunks({
      userId: params.userId,
      resourceId: params.resourceId,
      maxChunks: 14,
    });

    if (ordered.chunks.length === 0) {
      throw new AppError(
        422,
        'VALIDATION_ERROR',
        'No transcript or readable text exists for this lecture yet. Retrieve captions, transcribe uploaded media, or paste a transcript first.',
      );
    }

    const transcriptHash = crypto
      .createHash('sha256')
      .update(ordered.chunks.map((c) => c.contentText).join('\n'))
      .digest('hex');

    const uncertainTerms = Array.isArray(
      resource.resourceTranscript?.uncertainTermsJson,
    )
      ? (resource.resourceTranscript
          ?.uncertainTermsJson as unknown as UncertainScientificTermDTO[])
      : [];
    const warnings = Array.isArray(
      resource.resourceTranscript?.transcriptionWarningsJson,
    )
      ? (resource.resourceTranscript
          ?.transcriptionWarningsJson as unknown as TranscriptionWarningDTO[])
      : [];

    const results: LectureStudyPackItemResultDTO[] = [];
    const uniqueOutputs = Array.from(new Set(params.outputs));

    for (const key of uniqueOutputs) {
      try {
        const noteFmt = NOTE_OUTPUT_FORMAT_MAP[key];
        if (noteFmt) {
          const cacheKey = crypto
            .createHash('sha256')
            .update(
              JSON.stringify({
                transcriptHash,
                outputKey: 'NOTE',
                noteFormat: noteFmt,
                lang: params.preferredLanguage.trim().toLowerCase(),
              }),
            )
            .digest('hex');
          const hadCache =
            !params.forceRegenerate &&
            Boolean(await aiRepository.findLectureStudyPackCache(cacheKey));

          const note = await notesGeneratorService.generateNote({
            userId: params.userId,
            resourceId: params.resourceId,
            subjectId: resource.subjectId,
            examId: resource.examId,
            topicId: resource.topicId,
            noteFormat: noteFmt,
            sourceScope: 'LECTURE_STUDY_PACK',
            preferredLanguage: params.preferredLanguage,
            forceRegenerate: params.forceRegenerate,
          });
          results.push({
            key,
            status: 'SUCCESS',
            fromCache: hadCache,
            modelUsed: note.modelUsed,
            note,
          });
          continue;
        }

        if (key === 'MIND_MAP') {
          const item = await this.generateOrReuseMindMap({
            userId: params.userId,
            resourceId: params.resourceId,
            resourceTitle: resource.title,
            subjectId: resource.subjectId,
            examId: resource.examId,
            topicId: resource.topicId,
            preferredLanguage: params.preferredLanguage,
            transcriptHash,
            chunks: ordered.chunks,
            forceRegenerate: Boolean(params.forceRegenerate),
          });
          results.push(item);
          continue;
        }

        if (key === 'FLASHCARDS') {
          const item = await this.generateOrReuseFlashcards({
            userId: params.userId,
            resourceId: params.resourceId,
            resourceTitle: resource.title,
            subjectId: resource.subjectId,
            examId: resource.examId,
            topicId: resource.topicId,
            preferredLanguage: params.preferredLanguage,
            transcriptHash,
            chunks: ordered.chunks,
            forceRegenerate: Boolean(params.forceRegenerate),
          });
          results.push(item);
          continue;
        }

        if (key === 'NEET_MCQS') {
          const item = await this.generateOrReuseNeetMcqs({
            userId: params.userId,
            resourceId: params.resourceId,
            resourceTitle: resource.title,
            subjectId: resource.subjectId,
            examId: resource.examId,
            topicId: resource.topicId,
            preferredLanguage: params.preferredLanguage,
            transcriptHash,
            chunks: ordered.chunks,
            forceRegenerate: Boolean(params.forceRegenerate),
          });
          results.push(item);
        }
      } catch (err) {
        results.push({
          key,
          status: 'FAILED',
          fromCache: false,
          modelUsed: null,
          errorMessage:
            err instanceof Error
              ? err.message
              : `Unable to generate ${key.replace(/_/g, ' ')}.`,
        });
      }
    }

    return {
      resourceId: resource.id,
      resourceTitle: resource.title,
      language: params.preferredLanguage,
      chunkCountProcessed: ordered.chunks.length,
      uncertainTermsCount: uncertainTerms.length,
      transcriptionWarningsCount: warnings.length,
      items: results,
    };
  }

  private async generateOrReuseMindMap(params: {
    userId: string;
    resourceId: string;
    resourceTitle: string;
    subjectId: string | null;
    examId: string | null;
    topicId: string | null;
    preferredLanguage: string;
    transcriptHash: string;
    chunks: Awaited<
      ReturnType<typeof retrievalService.retrieveOrderedLectureChunks>
    >['chunks'];
    forceRegenerate: boolean;
  }): Promise<LectureStudyPackItemResultDTO> {
    const cacheKey = crypto
      .createHash('sha256')
      .update(
        JSON.stringify({
          transcriptHash: params.transcriptHash,
          outputKey: 'MIND_MAP',
          lang: params.preferredLanguage.trim().toLowerCase(),
        }),
      )
      .digest('hex');

    if (!params.forceRegenerate) {
      const cached = await aiRepository.findLectureStudyPackCache(cacheKey);
      if (cached && cached.payloadJson && typeof cached.payloadJson === 'object') {
        const payload = cached.payloadJson as {
          title?: string;
          rootNode?: MindMapNode;
        };
        if (payload.title && payload.rootNode) {
          await aiRepository.recordLectureStudyPackCacheHit(cacheKey).catch(() => {});
          await aiRepository
            .logUsage({
              userId: params.userId,
              provider: 'cache',
              feature: AIFeatureType.MIND_MAP,
              modelUsed: `cache:${cached.modelUsed}`,
              inputTokens: 0,
              outputTokens: 0,
              latencyMs: 1,
              status: AIUsageStatus.SUCCESS,
            })
            .catch(() => {});
          const created = await aiRepository.createMindMap({
            userId: params.userId,
            resourceId: params.resourceId,
            subjectId: params.subjectId,
            examId: params.examId,
            topicId: params.topicId,
            title: payload.title,
            rootNode: payload.rootNode,
            modelUsed: cached.modelUsed,
          });
          const dto: MindMapDTO = mapMindMapDTO(created);
          return {
            key: 'MIND_MAP',
            status: 'SUCCESS',
            fromCache: true,
            modelUsed: cached.modelUsed,
            mindMap: dto,
          };
        }
      }
    }

    const { systemInstruction, prompt } = buildMindMapPrompt({
      titleHint: `${params.resourceTitle} — Concept Mind Map`,
      maxDepth: 3,
      preferredLanguage: params.preferredLanguage,
      chunks: params.chunks,
    });

    const structured = await runLoggedAI(
      { userId: params.userId, feature: AIFeatureType.MIND_MAP },
      async () => {
        const out = await aiProvider.generateStructured({
          systemInstruction,
          prompt,
          schema: mindMapStructuredSchema,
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

    await aiRepository
      .upsertLectureStudyPackCache({
        cacheKey,
        transcriptHash: params.transcriptHash,
        outputKey: 'MIND_MAP',
        language: params.preferredLanguage,
        modelUsed: structured.modelUsed,
        payloadJson: {
          title: structured.data.title,
          rootNode: structured.data.rootNode,
        } as never,
      })
      .catch(() => {});

    const created = await aiRepository.createMindMap({
      userId: params.userId,
      resourceId: params.resourceId,
      subjectId: params.subjectId,
      examId: params.examId,
      topicId: params.topicId,
      title: structured.data.title,
      rootNode: structured.data.rootNode as MindMapNode,
      modelUsed: structured.modelUsed,
    });

    return {
      key: 'MIND_MAP',
      status: 'SUCCESS',
      fromCache: false,
      modelUsed: structured.modelUsed,
      mindMap: mapMindMapDTO(created),
    };
  }

  private async generateOrReuseFlashcards(params: {
    userId: string;
    resourceId: string;
    resourceTitle: string;
    subjectId: string | null;
    examId: string | null;
    topicId: string | null;
    preferredLanguage: string;
    transcriptHash: string;
    chunks: Awaited<
      ReturnType<typeof retrievalService.retrieveOrderedLectureChunks>
    >['chunks'];
    forceRegenerate: boolean;
  }): Promise<LectureStudyPackItemResultDTO> {
    const cacheKey = crypto
      .createHash('sha256')
      .update(
        JSON.stringify({
          transcriptHash: params.transcriptHash,
          outputKey: 'FLASHCARDS',
          lang: params.preferredLanguage.trim().toLowerCase(),
        }),
      )
      .digest('hex');

    if (!params.forceRegenerate) {
      const cached = await aiRepository.findLectureStudyPackCache(cacheKey);
      if (cached && cached.payloadJson && typeof cached.payloadJson === 'object') {
        const payload = cached.payloadJson as {
          title?: string;
          description?: string;
          cards?: Array<{
            frontQuestion: string;
            backAnswer: string;
            topicName?: string;
            subjectName?: string;
            difficulty?: DifficultyLevel;
            explanation?: string;
            sourceReference?: string;
          }>;
        };
        if (payload.title && Array.isArray(payload.cards) && payload.cards.length > 0) {
          await aiRepository.recordLectureStudyPackCacheHit(cacheKey).catch(() => {});
          await aiRepository
            .logUsage({
              userId: params.userId,
              provider: 'cache',
              feature: AIFeatureType.FLASHCARDS,
              modelUsed: `cache:${cached.modelUsed}`,
              inputTokens: 0,
              outputTokens: 0,
              latencyMs: 1,
              status: AIUsageStatus.SUCCESS,
            })
            .catch(() => {});
          const deck = await aiRepository.createFlashcardDeck({
            userId: params.userId,
            resourceId: params.resourceId,
            subjectId: params.subjectId,
            examId: params.examId,
            topicId: params.topicId,
            title: payload.title,
            description: payload.description ?? null,
            difficulty: DifficultyLevel.MEDIUM,
            cards: payload.cards.map((c) => ({
              frontQuestion: c.frontQuestion,
              backAnswer: c.backAnswer,
              topicName: c.topicName,
              subjectName: c.subjectName,
              difficulty: c.difficulty ?? DifficultyLevel.MEDIUM,
              explanation: c.explanation,
              sourceReference: c.sourceReference,
            })),
          });
          const dto: FlashcardDeckDTO = mapFlashcardDeckDTO(deck);
          return {
            key: 'FLASHCARDS',
            status: 'SUCCESS',
            fromCache: true,
            modelUsed: cached.modelUsed,
            flashcardDeck: dto,
          };
        }
      }
    }

    const { systemInstruction, prompt } = buildFlashcardsPrompt({
      titleHint: `${params.resourceTitle} — Active Recall Flashcards`,
      cardCount: 10,
      difficulty: 'MEDIUM',
      preferredLanguage: params.preferredLanguage,
      chunks: params.chunks,
    });

    const structured = await runLoggedAI(
      { userId: params.userId, feature: AIFeatureType.FLASHCARDS },
      async () => {
        const out = await aiProvider.generateStructured({
          systemInstruction,
          prompt,
          schema: flashcardsStructuredSchema,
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

    await aiRepository
      .upsertLectureStudyPackCache({
        cacheKey,
        transcriptHash: params.transcriptHash,
        outputKey: 'FLASHCARDS',
        language: params.preferredLanguage,
        modelUsed: structured.modelUsed,
        payloadJson: structured.data as never,
      })
      .catch(() => {});

    const deck = await aiRepository.createFlashcardDeck({
      userId: params.userId,
      resourceId: params.resourceId,
      subjectId: params.subjectId,
      examId: params.examId,
      topicId: params.topicId,
      title: structured.data.title,
      description: structured.data.description ?? null,
      difficulty: DifficultyLevel.MEDIUM,
      cards: structured.data.cards.map((c) => ({
        frontQuestion: c.frontQuestion,
        backAnswer: c.backAnswer,
        topicName: c.topicName,
        subjectName: c.subjectName,
        difficulty: c.difficulty as DifficultyLevel,
        explanation: c.explanation,
        sourceReference: c.sourceReference,
      })),
    });

    return {
      key: 'FLASHCARDS',
      status: 'SUCCESS',
      fromCache: false,
      modelUsed: structured.modelUsed,
      flashcardDeck: mapFlashcardDeckDTO(deck),
    };
  }

  private async generateOrReuseNeetMcqs(params: {
    userId: string;
    resourceId: string;
    resourceTitle: string;
    subjectId: string | null;
    examId: string | null;
    topicId: string | null;
    preferredLanguage: string;
    transcriptHash: string;
    chunks: Awaited<
      ReturnType<typeof retrievalService.retrieveOrderedLectureChunks>
    >['chunks'];
    forceRegenerate: boolean;
  }): Promise<LectureStudyPackItemResultDTO> {
    const cacheKey = crypto
      .createHash('sha256')
      .update(
        JSON.stringify({
          transcriptHash: params.transcriptHash,
          outputKey: 'NEET_MCQS',
          lang: params.preferredLanguage.trim().toLowerCase(),
        }),
      )
      .digest('hex');

    if (!params.forceRegenerate) {
      const cached = await aiRepository.findLectureStudyPackCache(cacheKey);
      if (cached && cached.payloadJson && typeof cached.payloadJson === 'object') {
        const payload = cached.payloadJson as {
          title?: string;
          questions?: Array<{
            questionType: AIQuizQuestionType;
            difficulty: DifficultyLevel;
            stem: string;
            options: Array<{ key: string; text: string }> | null;
            correctAnswer: string;
            explanation: string;
            sourceReference?: string;
          }>;
        };
        if (payload.title && Array.isArray(payload.questions) && payload.questions.length > 0) {
          await aiRepository.recordLectureStudyPackCacheHit(cacheKey).catch(() => {});
          await aiRepository
            .logUsage({
              userId: params.userId,
              provider: 'cache',
              feature: AIFeatureType.QUIZ,
              modelUsed: `cache:${cached.modelUsed}`,
              inputTokens: 0,
              outputTokens: 0,
              latencyMs: 1,
              status: AIUsageStatus.SUCCESS,
            })
            .catch(() => {});
          const quiz = await aiRepository.createGeneratedQuiz({
            userId: params.userId,
            resourceId: params.resourceId,
            subjectId: params.subjectId,
            examId: params.examId,
            topicId: params.topicId,
            title: payload.title,
            questionType: AIQuizQuestionType.MCQ_SINGLE,
            difficulty: DifficultyLevel.MEDIUM,
            questions: payload.questions,
          });
          const dto: GeneratedQuizDTO = mapGeneratedQuizDTO(quiz);
          return {
            key: 'NEET_MCQS',
            status: 'SUCCESS',
            fromCache: true,
            modelUsed: cached.modelUsed,
            quiz: dto,
          };
        }
      }
    }

    const { systemInstruction, prompt } = buildQuizPrompt({
      titleHint: `${params.resourceTitle} — NEET Practice MCQs`,
      topicPrompt:
        'Create NEET UG exam-oriented MCQs strictly grounded in the lecture transcript timestamps. Clearly label as AI practice; never fabricate official PYQ years.',
      questionType: 'MCQ_SINGLE',
      difficulty: 'MEDIUM',
      questionCount: 8,
      preferredLanguage: params.preferredLanguage,
      chunks: params.chunks,
    });

    const structured = await runLoggedAI(
      { userId: params.userId, feature: AIFeatureType.QUIZ },
      async () => {
        const out = await aiProvider.generateStructured({
          systemInstruction,
          prompt,
          schema: quizStructuredSchema,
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

    await aiRepository
      .upsertLectureStudyPackCache({
        cacheKey,
        transcriptHash: params.transcriptHash,
        outputKey: 'NEET_MCQS',
        language: params.preferredLanguage,
        modelUsed: structured.modelUsed,
        payloadJson: structured.data as never,
      })
      .catch(() => {});

    const quiz = await aiRepository.createGeneratedQuiz({
      userId: params.userId,
      resourceId: params.resourceId,
      subjectId: params.subjectId,
      examId: params.examId,
      topicId: params.topicId,
      title: structured.data.title,
      questionType: AIQuizQuestionType.MCQ_SINGLE,
      difficulty: DifficultyLevel.MEDIUM,
      questions: structured.data.questions.map((q) => ({
        questionType: (q.questionType || 'MCQ_SINGLE') as AIQuizQuestionType,
        difficulty: (q.difficulty || 'MEDIUM') as DifficultyLevel,
        stem: q.stem,
        options: q.options ?? null,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
        sourceReference: q.sourceReference,
      })),
    });

    return {
      key: 'NEET_MCQS',
      status: 'SUCCESS',
      fromCache: false,
      modelUsed: structured.modelUsed,
      quiz: mapGeneratedQuizDTO(quiz),
    };
  }
}

export const lectureStudyPackService = new LectureStudyPackService();
