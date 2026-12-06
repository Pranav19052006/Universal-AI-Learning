import type {
  AdminAISettingsOverviewDTO,
  AdminUpdateAISettingsPayload,
  AIConversationDTO,
  AIProviderId,
  AIProviderTestResultDTO,
  AIQuizQuestionType,
  AIStatusResponse,
  AIUsageDashboardDTO,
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
  NeetDoubtQuestionType,
  NeetSubjectTag,
  NoteOutputFormat,
  NoteSection,
  RevisionItemDTO,
  TutorFollowUpAction,
} from '@universal-ai-learning/shared';
import { apiRequest } from './apiClient';

export const AI_PROVIDER_CHANGED_EVENT = 'ual-ai-provider-changed';

export function emitAiProviderChanged(status: AIStatusResponse): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<AIStatusResponse>(AI_PROVIDER_CHANGED_EVENT, { detail: status }),
    );
  }
}

export const aiApi = {
  getStatus: () => apiRequest<AIStatusResponse>('/ai/status'),
  updatePreferences: async (payload: {
    provider: AIProviderId;
    model?: string | null;
  }): Promise<AIStatusResponse> => {
    const status = await apiRequest<AIStatusResponse>('/ai/preferences', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    emitAiProviderChanged(status);
    return status;
  },
  getUsageDashboard: () => apiRequest<AIUsageDashboardDTO>('/ai/usage'),
  testProvider: (payload: { provider: AIProviderId; model?: string | null }) =>
    apiRequest<AIProviderTestResultDTO>('/ai/test-provider', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Tutor & Conversations
  askTutor: (payload: {
    conversationId?: string | null;
    question: string;
    resourceId?: string | null;
    subjectId?: string | null;
    examId?: string | null;
    topicId?: string | null;
    subjectTag?: NeetSubjectTag;
    questionTypeTag?: NeetDoubtQuestionType;
    explanationLevel?: ExplanationLevel;
    learningCategory?: 'SCHOOL' | 'COLLEGE' | 'COMPETITIVE' | 'PROFESSIONAL';
    explanationStyle?: ExplanationStyle;
    followUpAction?: TutorFollowUpAction;
    preferredLanguage?: string;
    saveConversation?: boolean;
    regenerate?: boolean;
  }) =>
    apiRequest<{ conversation: AIConversationDTO }>('/ai/tutor/ask', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Admin AI Provider Settings & Budget Controls (ADMIN / SUPER_ADMIN only)
  adminGetSettings: () =>
    apiRequest<AdminAISettingsOverviewDTO>('/admin/ai-settings'),
  adminUpdateSettings: (payload: AdminUpdateAISettingsPayload) =>
    apiRequest<AdminAISettingsOverviewDTO>('/admin/ai-settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  adminTestProvider: (payload: { provider?: AIProviderId; model?: string | null }) =>
    apiRequest<{
      testResult: AIProviderTestResultDTO;
      overview: AdminAISettingsOverviewDTO;
    }>('/admin/ai-settings/test-provider', {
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
    return apiRequest<AIConversationDTO[]>(`/ai/conversations${suffix}`);
  },

  getConversation: (id: string) =>
    apiRequest<{ conversation: AIConversationDTO }>(`/ai/conversations/${id}`),

  toggleSaveConversation: (id: string, isSaved: boolean) =>
    apiRequest<{ conversation: AIConversationDTO }>(`/ai/conversations/${id}/save`, {
      method: 'PATCH',
      body: JSON.stringify({ isSaved }),
    }),

  deleteConversation: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/ai/conversations/${id}`, {
      method: 'DELETE',
    }),

  bookmarkMessage: (id: string, isBookmarked: boolean) =>
    apiRequest<{ message: { id: string; isBookmarked: boolean } }>(
      `/ai/messages/${id}/bookmark`,
      {
        method: 'PATCH',
        body: JSON.stringify({ isBookmarked }),
      },
    ),

  // Notes & Lecture Study Pack
  generateLectureStudyPack: (payload: {
    resourceId: string;
    outputs?: LectureStudyPackOutputKey[];
    preferredLanguage?: string;
    forceRegenerate?: boolean;
  }) =>
    apiRequest<LectureStudyPackResponseDTO>('/ai/lecture-study-pack', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  generateNote: (payload: {
    resourceId?: string | null;
    subjectId?: string | null;
    examId?: string | null;
    topicId?: string | null;
    title?: string;
    topicPrompt?: string;
    noteFormat: NoteOutputFormat;
    preferredLanguage?: string;
    forceRegenerate?: boolean;
  }) =>
    apiRequest<{ note: GeneratedNoteDTO }>('/ai/notes/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listNotes: () => apiRequest<GeneratedNoteDTO[]>('/ai/notes'),
  getNote: (id: string) => apiRequest<{ note: GeneratedNoteDTO }>(`/ai/notes/${id}`),
  updateNote: (
    id: string,
    payload: { title?: string; contentMarkdown?: string; sections?: NoteSection[] },
  ) =>
    apiRequest<{ note: GeneratedNoteDTO }>(`/ai/notes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  regenerateNoteSection: (id: string, sectionId: string, instruction?: string) =>
    apiRequest<{ note: GeneratedNoteDTO }>(`/ai/notes/${id}/regenerate-section`, {
      method: 'POST',
      body: JSON.stringify({ sectionId, instruction }),
    }),
  deleteNote: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/ai/notes/${id}`, { method: 'DELETE' }),

  // Mind Maps
  generateMindMap: (payload: {
    resourceId?: string | null;
    title?: string;
    topicPrompt?: string;
    maxDepth?: number;
    preferredLanguage?: string;
  }) =>
    apiRequest<{ mindMap: MindMapDTO }>('/ai/mind-maps/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listMindMaps: () => apiRequest<MindMapDTO[]>('/ai/mind-maps'),
  regenerateMindMapBranch: (id: string, nodeId: string, instruction?: string) =>
    apiRequest<{ mindMap: MindMapDTO }>(`/ai/mind-maps/${id}/regenerate-branch`, {
      method: 'POST',
      body: JSON.stringify({ nodeId, instruction }),
    }),
  deleteMindMap: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/ai/mind-maps/${id}`, { method: 'DELETE' }),

  // Flashcards
  generateFlashcards: (payload: {
    resourceId?: string | null;
    title?: string;
    topicPrompt?: string;
    cardCount?: number;
    difficulty?: 'EASY' | 'MEDIUM' | 'HARD';
    preferredLanguage?: string;
  }) =>
    apiRequest<{ deck: FlashcardDeckDTO }>('/ai/flashcards/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listFlashcardDecks: () => apiRequest<FlashcardDeckDTO[]>('/ai/flashcards/decks'),
  updateFlashcardMastery: (
    cardId: string,
    masteryStatus: FlashcardMasteryStatus,
    quality?: number,
  ) =>
    apiRequest<{ card: FlashcardDTO }>(`/ai/flashcards/${cardId}/mastery`, {
      method: 'PATCH',
      body: JSON.stringify({ masteryStatus, quality }),
    }),
  deleteFlashcardDeck: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/ai/flashcards/decks/${id}`, {
      method: 'DELETE',
    }),

  // Quizzes
  generateQuiz: (payload: {
    resourceId?: string | null;
    title?: string;
    topicPrompt?: string;
    subjectName?: string;
    chapterTitle?: string;
    questionType: AIQuizQuestionType;
    difficulty?: 'EASY' | 'MEDIUM' | 'HARD';
    questionCount?: number;
    timeLimitMinutes?: number;
    positiveMarks?: number;
    negativeMarks?: number;
    preferredLanguage?: string;
  }) =>
    apiRequest<{ quiz: GeneratedQuizDTO }>('/ai/quizzes/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listQuizzes: () => apiRequest<GeneratedQuizDTO[]>('/ai/quizzes'),
  submitQuiz: (
    id: string,
    answers: Array<{ questionId: string; answer: string }>,
  ) =>
    apiRequest<{ quiz: GeneratedQuizDTO }>(`/ai/quizzes/${id}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    }),
  deleteQuiz: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/ai/quizzes/${id}`, { method: 'DELETE' }),

  // Document Chat (RAG)
  askDocumentChat: (payload: {
    conversationId?: string | null;
    resourceIds: string[];
    question: string;
    preferredLanguage?: string;
  }) =>
    apiRequest<{ conversation: AIConversationDTO; insufficientSource: boolean }>(
      '/ai/document-chat/ask',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  // Revision Assistant
  listRevisionItems: () =>
    apiRequest<{ items: RevisionItemDTO[] }>('/ai/revision'),
  generateRevisionPlan: (payload: {
    resourceId?: string | null;
    focusTopic?: string;
  }) =>
    apiRequest<{ items: RevisionItemDTO[] }>('/ai/revision/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateRevisionStatus: (
    id: string,
    status: 'DUE' | 'REVIEWED' | 'MASTERED',
  ) =>
    apiRequest<{ item: RevisionItemDTO }>(`/ai/revision/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
};
