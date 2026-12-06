import type {
  AIConversationDTO,
  AIQuizQuestionType,
  AIStatusResponse,
  ExplanationLevel,
  ExplanationStyle,
  FlashcardDTO,
  FlashcardDeckDTO,
  FlashcardMasteryStatus,
  GeneratedNoteDTO,
  GeneratedQuizDTO,
  LectureStudyPackOutputKey,
  LectureStudyPackResponseDTO,
  MindMapDTO,
  NoteOutputFormat,
  RevisionItemDTO,
  TutorFollowUpAction,
} from '@universal-ai-learning/shared';
import { mobileApiRequest } from './apiClient';

export const mobileAiApi = {
  getStatus: () => mobileApiRequest<AIStatusResponse>('/ai/status', { method: 'GET' }),

  askTutor: (payload: {
    conversationId?: string | null;
    question: string;
    resourceId?: string | null;
    explanationLevel?: ExplanationLevel;
    explanationStyle?: ExplanationStyle;
    followUpAction?: TutorFollowUpAction;
    saveConversation?: boolean;
  }) =>
    mobileApiRequest<{ conversation: AIConversationDTO }>('/ai/tutor/ask', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listConversations: (params?: {
    kind?: 'TUTOR' | 'DOCUMENT_CHAT';
    search?: string;
    savedOnly?: boolean;
  }) => {
    const qs = new URLSearchParams();
    if (params?.kind) qs.set('kind', params.kind);
    if (params?.search) qs.set('search', params.search);
    if (params?.savedOnly) qs.set('savedOnly', 'true');
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return mobileApiRequest<AIConversationDTO[]>(`/ai/conversations${suffix}`, {
      method: 'GET',
    });
  },

  getConversation: (id: string) =>
    mobileApiRequest<{ conversation: AIConversationDTO }>(`/ai/conversations/${id}`, {
      method: 'GET',
    }),

  toggleSaveConversation: (id: string, isSaved: boolean) =>
    mobileApiRequest<{ conversation: AIConversationDTO }>(`/ai/conversations/${id}/save`, {
      method: 'PATCH',
      body: JSON.stringify({ isSaved }),
    }),

  bookmarkMessage: (id: string, isBookmarked: boolean) =>
    mobileApiRequest<{ message: { id: string; isBookmarked: boolean } }>(
      `/ai/messages/${id}/bookmark`,
      {
        method: 'PATCH',
        body: JSON.stringify({ isBookmarked }),
      },
    ),

  generateLectureStudyPack: (payload: {
    resourceId: string;
    outputs?: LectureStudyPackOutputKey[];
    preferredLanguage?: string;
    forceRegenerate?: boolean;
  }) =>
    mobileApiRequest<LectureStudyPackResponseDTO>('/ai/lecture-study-pack', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  generateNote: (payload: {
    resourceId?: string | null;
    topicPrompt?: string;
    noteFormat: NoteOutputFormat;
    preferredLanguage?: string;
    forceRegenerate?: boolean;
  }) =>
    mobileApiRequest<{ note: GeneratedNoteDTO }>('/ai/notes/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listNotes: () => mobileApiRequest<GeneratedNoteDTO[]>('/ai/notes', { method: 'GET' }),
  regenerateNoteSection: (id: string, sectionId: string) =>
    mobileApiRequest<{ note: GeneratedNoteDTO }>(`/ai/notes/${id}/regenerate-section`, {
      method: 'POST',
      body: JSON.stringify({ sectionId }),
    }),

  generateMindMap: (payload: {
    resourceId?: string | null;
    topicPrompt?: string;
    maxDepth?: number;
  }) =>
    mobileApiRequest<{ mindMap: MindMapDTO }>('/ai/mind-maps/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listMindMaps: () => mobileApiRequest<MindMapDTO[]>('/ai/mind-maps', { method: 'GET' }),
  regenerateMindMapBranch: (id: string, nodeId: string) =>
    mobileApiRequest<{ mindMap: MindMapDTO }>(`/ai/mind-maps/${id}/regenerate-branch`, {
      method: 'POST',
      body: JSON.stringify({ nodeId }),
    }),

  generateFlashcards: (payload: {
    resourceId?: string | null;
    topicPrompt?: string;
    cardCount?: number;
    difficulty?: 'EASY' | 'MEDIUM' | 'HARD';
  }) =>
    mobileApiRequest<{ deck: FlashcardDeckDTO }>('/ai/flashcards/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listFlashcardDecks: () =>
    mobileApiRequest<FlashcardDeckDTO[]>('/ai/flashcards/decks', { method: 'GET' }),
  updateFlashcardMastery: (
    cardId: string,
    masteryStatus: FlashcardMasteryStatus,
    quality?: number,
  ) =>
    mobileApiRequest<{ card: FlashcardDTO }>(`/ai/flashcards/${cardId}/mastery`, {
      method: 'PATCH',
      body: JSON.stringify({ masteryStatus, quality }),
    }),

  generateQuiz: (payload: {
    resourceId?: string | null;
    topicPrompt?: string;
    questionType: AIQuizQuestionType;
    difficulty?: 'EASY' | 'MEDIUM' | 'HARD';
    questionCount?: number;
  }) =>
    mobileApiRequest<{ quiz: GeneratedQuizDTO }>('/ai/quizzes/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listQuizzes: () =>
    mobileApiRequest<GeneratedQuizDTO[]>('/ai/quizzes', { method: 'GET' }),
  submitQuiz: (
    id: string,
    answers: Array<{ questionId: string; answer: string }>,
  ) =>
    mobileApiRequest<{ quiz: GeneratedQuizDTO }>(`/ai/quizzes/${id}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    }),

  askDocumentChat: (payload: {
    conversationId?: string | null;
    resourceIds: string[];
    question: string;
  }) =>
    mobileApiRequest<{ conversation: AIConversationDTO; insufficientSource: boolean }>(
      '/ai/document-chat/ask',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  listRevisionItems: () =>
    mobileApiRequest<{ items: RevisionItemDTO[] }>('/ai/revision', { method: 'GET' }),
  generateRevisionPlan: (payload: {
    resourceId?: string | null;
    focusTopic?: string;
  }) =>
    mobileApiRequest<{ items: RevisionItemDTO[] }>('/ai/revision/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateRevisionStatus: (id: string, status: 'DUE' | 'REVIEWED' | 'MASTERED') =>
    mobileApiRequest<{ item: RevisionItemDTO }>(`/ai/revision/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  prepareWeeklyTest: (payload: {
    studiedTopics: string[];
    weakTopics?: string[];
    mistakeSummaries?: string[];
    questionCount?: number;
  }) =>
    mobileApiRequest<{ quiz: GeneratedQuizDTO }>('/ai/weekly-test/prepare', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
