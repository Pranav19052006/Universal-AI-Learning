import type {
  AdaptiveRescheduleProposalDTO,
  ComprehensiveAnalyticsDTO,
  ExamCountdownDTO,
  LearningGoalDTO,
  PreferredStudySlot,
  RevisionCenterSummaryDTO,
  RevisionRating,
  RevisionScheduleDTO,
  StudyAvailabilityDTO,
  StudyAssistantResponseDTO,
  StudyPlanDTO,
  StudyPlanKind,
  StudyPlanTaskDTO,
  StudyTaskStatus,
  SyllabusProgressDTO,
  SyllabusTopicStatus,
  WeakTopicInsightDTO,
} from '@universal-ai-learning/shared';
import { mobileApiRequest } from './apiClient';

export const mobilePlannerApi = {
  saveGoal: (payload: {
    goalCategory: 'SCHOOL' | 'COLLEGE' | 'COMPETITIVE' | 'PROFESSIONAL';
    educationLevel: string;
    courseOrDegree: string;
    targetTitle: string;
    examDate?: string | null;
    targetScore?: string | null;
    subjects: string[];
    pendingChapters?: string[];
    completedChapters?: string[];
    weakSubjects?: string[];
  }) =>
    mobileApiRequest<{ goal: LearningGoalDTO }>('/planner/goals', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listGoals: () =>
    mobileApiRequest<{ goals: LearningGoalDTO[] }>('/planner/goals', { method: 'GET' }),

  saveAvailability: (payload: {
    dailyStudyHours: number;
    preferredSlot: PreferredStudySlot;
    weeklyHolidays: string[];
  }) =>
    mobileApiRequest<{ availability: StudyAvailabilityDTO }>('/planner/availability', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getAvailability: () =>
    mobileApiRequest<{ availability: StudyAvailabilityDTO | null }>('/planner/availability', {
      method: 'GET',
    }),

  generatePlan: (payload: {
    planKind: StudyPlanKind;
    daysCount: number;
    useAiSuggestions?: boolean;
  }) =>
    mobileApiRequest<{ plan: StudyPlanDTO }>('/planner/plans/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listPlans: () =>
    mobileApiRequest<{ plans: StudyPlanDTO[] }>('/planner/plans', { method: 'GET' }),

  adaptPlan: (planId: string, confirmApply: boolean) =>
    mobileApiRequest<{
      proposal: AdaptiveRescheduleProposalDTO;
      appliedPlan?: StudyPlanDTO;
    }>('/planner/plans/adapt', {
      method: 'POST',
      body: JSON.stringify({ planId, confirmApply }),
    }),

  updateTask: (taskId: string, status: StudyTaskStatus) =>
    mobileApiRequest<{ task: StudyPlanTaskDTO }>(`/planner/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  listSyllabus: () =>
    mobileApiRequest<{ items: SyllabusProgressDTO[] }>('/planner/syllabus', { method: 'GET' }),

  updateSyllabus: (payload: {
    subjectName: string;
    chapterTitle: string;
    topicTitle: string;
    status: SyllabusTopicStatus;
  }) =>
    mobileApiRequest<{ item: SyllabusProgressDTO }>('/planner/syllabus', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getCountdown: () =>
    mobileApiRequest<{ countdown: ExamCountdownDTO }>('/planner/countdown', { method: 'GET' }),

  getRevisionCenter: () =>
    mobileApiRequest<{ summary: RevisionCenterSummaryDTO }>('/planner/revisions', {
      method: 'GET',
    }),

  rateRevision: (id: string, rating: RevisionRating) =>
    mobileApiRequest<{ schedule: RevisionScheduleDTO }>(`/planner/revisions/${id}/rate`, {
      method: 'POST',
      body: JSON.stringify({ rating }),
    }),

  getWeakTopics: () =>
    mobileApiRequest<{ weakTopics: WeakTopicInsightDTO[] }>('/planner/weak-topics', {
      method: 'GET',
    }),

  getAnalytics: () =>
    mobileApiRequest<{ analytics: ComprehensiveAnalyticsDTO }>('/planner/analytics', {
      method: 'GET',
    }),

  askAssistant: (question: string) =>
    mobileApiRequest<{ reply: StudyAssistantResponseDTO }>('/planner/assistant/ask', {
      method: 'POST',
      body: JSON.stringify({ question, useAi: true }),
    }),
};
