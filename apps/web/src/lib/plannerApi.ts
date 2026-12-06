import type {
  AdaptiveRescheduleProposalDTO,
  ComprehensiveAnalyticsDTO,
  ExamCountdownDTO,
  LearningGoalDTO,
  PreferredStudySlot,
  RevisionCenterSummaryDTO,
  RevisionRating,
  RevisionScheduleDTO,
  RevisionSourceKind,
  StudyActivityType,
  StudyAvailabilityDTO,
  StudyAssistantResponseDTO,
  StudyPlanDTO,
  StudyPlanKind,
  StudyPlanTaskDTO,
  StudyReminderDTO,
  StudySessionDTO,
  StudyTaskStatus,
  SyllabusProgressDTO,
  SyllabusTopicStatus,
  WeakTopicInsightDTO,
} from '@universal-ai-learning/shared';
import { apiRequest } from './apiClient';

export const plannerApi = {
  // Goals & Availability
  saveGoal: (payload: {
    goalId?: string | null;
    goalCategory: 'SCHOOL' | 'COLLEGE' | 'COMPETITIVE' | 'PROFESSIONAL';
    educationLevel: string;
    courseOrDegree: string;
    examId?: string | null;
    targetTitle: string;
    examDate?: string | null;
    targetScore?: string | null;
    subjects: string[];
    completedChapters?: string[];
    pendingChapters?: string[];
    strongSubjects?: string[];
    weakSubjects?: string[];
    skillTags?: string[];
  }) =>
    apiRequest<{ goal: LearningGoalDTO }>('/planner/goals', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listGoals: () => apiRequest<{ goals: LearningGoalDTO[] }>('/planner/goals'),

  saveAvailability: (payload: {
    dailyStudyHours: number;
    preferredSlot: PreferredStudySlot;
    preferredStartTime?: string | null;
    weeklyHolidays: string[];
    unavailableDates?: string[];
  }) =>
    apiRequest<{ availability: StudyAvailabilityDTO }>('/planner/availability', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getAvailability: () =>
    apiRequest<{ availability: StudyAvailabilityDTO | null }>('/planner/availability'),

  // Plans & Tasks
  generatePlan: (payload: {
    goalId?: string | null;
    title?: string;
    planKind: StudyPlanKind;
    startDate?: string;
    daysCount: number;
    useAiSuggestions?: boolean;
  }) =>
    apiRequest<{ plan: StudyPlanDTO }>('/planner/plans/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listPlans: () => apiRequest<{ plans: StudyPlanDTO[] }>('/planner/plans'),

  adaptPlan: (planId: string, confirmApply: boolean, reasonOverride?: string) =>
    apiRequest<{
      proposal: AdaptiveRescheduleProposalDTO;
      appliedPlan?: StudyPlanDTO;
    }>('/planner/plans/adapt', {
      method: 'POST',
      body: JSON.stringify({ planId, confirmApply, reasonOverride }),
    }),

  deletePlan: (planId: string) =>
    apiRequest<{ deleted: boolean }>(`/planner/plans/${planId}`, { method: 'DELETE' }),

  updateTask: (
    taskId: string,
    payload: {
      status?: StudyTaskStatus;
      scheduledDate?: string;
      estimatedMinutes?: number;
      focusRating?: number;
      sessionNotes?: string;
    },
  ) =>
    apiRequest<{ task: StudyPlanTaskDTO }>(`/planner/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Study Sessions
  logSession: (payload: {
    planTaskId?: string | null;
    subjectName: string;
    topicTitle: string;
    activityType: StudyActivityType;
    durationMinutes: number;
    focusRating?: number;
    notes?: string | null;
  }) =>
    apiRequest<{ session: StudySessionDTO }>('/planner/sessions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listSessions: () => apiRequest<{ sessions: StudySessionDTO[] }>('/planner/sessions'),

  // Syllabus & Exam Countdown
  updateSyllabus: (payload: {
    subjectName: string;
    chapterTitle: string;
    topicTitle: string;
    status: SyllabusTopicStatus;
    selfDifficulty?: number;
  }) =>
    apiRequest<{ item: SyllabusProgressDTO }>('/planner/syllabus', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  listSyllabus: () => apiRequest<{ items: SyllabusProgressDTO[] }>('/planner/syllabus'),

  createMilestone: (payload: {
    goalId: string;
    title: string;
    targetDate: string;
    isCompleted?: boolean;
  }) =>
    apiRequest<{ milestone: { id: string; title: string; targetDate: string; isCompleted: boolean } }>(
      '/planner/milestones',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  getCountdown: () => apiRequest<{ countdown: ExamCountdownDTO }>('/planner/countdown'),

  // Revision Engine
  getRevisionCenter: () =>
    apiRequest<{ summary: RevisionCenterSummaryDTO }>('/planner/revisions'),

  scheduleRevision: (payload: {
    sourceKind?: RevisionSourceKind;
    title: string;
    subjectName?: string | null;
    topicName?: string | null;
    dueInDays?: number;
  }) =>
    apiRequest<{ schedule: RevisionScheduleDTO }>('/planner/revisions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  rateRevision: (id: string, rating: RevisionRating, notes?: string) =>
    apiRequest<{ schedule: RevisionScheduleDTO }>(`/planner/revisions/${id}/rate`, {
      method: 'POST',
      body: JSON.stringify({ rating, notes }),
    }),

  // Weak Topics, Comprehensive Analytics, Study Assistant & Reminders
  getWeakTopics: () =>
    apiRequest<{ weakTopics: WeakTopicInsightDTO[] }>('/planner/weak-topics'),

  getAnalytics: () =>
    apiRequest<{ analytics: ComprehensiveAnalyticsDTO }>('/planner/analytics'),

  askAssistant: (question: string, useAi = true) =>
    apiRequest<{ reply: StudyAssistantResponseDTO }>('/planner/assistant/ask', {
      method: 'POST',
      body: JSON.stringify({ question, useAi }),
    }),

  listReminders: () => apiRequest<{ reminders: StudyReminderDTO[] }>('/planner/reminders'),
};
