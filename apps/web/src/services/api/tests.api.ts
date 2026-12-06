import { aiApi } from '../../lib/aiApi';
import { examApi } from '../../lib/examApi';
import { apiRequest } from './client';

export const testsApi = {
  // DPP
  generateDpp: examApi.generateDpp,
  listDpps: examApi.listDpps,
  getDpp: examApi.getDpp,
  submitDpp: examApi.submitDpp,

  // Mock Tests & Timed CBT Attempts
  listMockTests: examApi.listMockTests,
  createMockTest: examApi.createMockTest,
  startAttempt: examApi.startAttempt,
  listAttempts: examApi.listAttempts,
  getAttempt: examApi.getAttempt,
  saveResponse: examApi.saveResponse,
  submitAttempt: examApi.submitAttempt,
  getExamAnalytics: examApi.getAnalytics,

  // AI Quizzes & 7-Day Weekly Test
  generateQuiz: aiApi.generateQuiz,
  listQuizzes: aiApi.listQuizzes,
  submitQuiz: aiApi.submitQuiz,
  deleteQuiz: aiApi.deleteQuiz,
  prepareWeeklyTest: (payload: { title?: string; questionCount?: number } = {}) =>
    apiRequest('/ai/weekly-test/prepare', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
