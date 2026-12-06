import type { Request, Response } from 'express';
import { dppService } from '../services/exam/dppService';
import { mockTestService } from '../services/exam/mockTestService';
import { questionBankService } from '../services/exam/questionBankService';
import { questionGeneratorService } from '../services/exam/questionGeneratorService';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';

function requireUserId(req: Request): string {
  const userId = req.auth?.userId;
  if (!userId) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return userId;
}

function getParam(req: Request, key: string): string {
  const raw = req.params[key];
  if (Array.isArray(raw)) return raw[0] ?? '';
  return raw ?? '';
}

// Configurable Exams
export async function listExamConfigsController(req: Request, res: Response) {
  requireUserId(req);
  const category = typeof req.query.category === 'string' ? (req.query.category as never) : undefined;
  const search = typeof req.query.search === 'string' ? req.query.search : undefined;
  const exams = await questionBankService.listConfigurableExams(category, search);
  sendSuccess(req, res, { exams });
}

export async function getExamConfigController(req: Request, res: Response) {
  requireUserId(req);
  const exam = await questionBankService.getExamConfig(getParam(req, 'id'));
  sendSuccess(req, res, { exam });
}

export async function upsertExamConfigController(req: Request, res: Response) {
  requireUserId(req);
  const exam = await questionBankService.upsertExamConfig(req.body);
  sendSuccess(req, res, { exam }, 201);
}

// Question Bank & PYQs
export async function listQuestionsController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const q = req.query as Record<string, unknown>;
  const result = await questionBankService.listQuestions({
    userId,
    examId: typeof q.examId === 'string' ? q.examId : undefined,
    subjectId: typeof q.subjectId === 'string' ? q.subjectId : undefined,
    chapterId: typeof q.chapterId === 'string' ? q.chapterId : undefined,
    topicId: typeof q.topicId === 'string' ? q.topicId : undefined,
    difficulty: typeof q.difficulty === 'string' ? (q.difficulty as never) : undefined,
    questionType: typeof q.questionType === 'string' ? (q.questionType as never) : undefined,
    isPyq: typeof q.isPyq === 'boolean' ? q.isPyq : undefined,
    pyqYear: typeof q.pyqYear === 'number' ? q.pyqYear : undefined,
    verificationStatus:
      typeof q.verificationStatus === 'string' ? (q.verificationStatus as never) : undefined,
    search: typeof q.search === 'string' ? q.search : undefined,
    page: Number(q.page) || 1,
    limit: Number(q.limit) || 20,
  });
  sendSuccess(req, res, result.items, 200, result.meta);
}

export async function getQuestionByIdController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const question = await questionBankService.getQuestionById(userId, getParam(req, 'id'));
  sendSuccess(req, res, { question });
}

export async function createQuestionController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const question = await questionBankService.createQuestion({ userId, ...req.body });
  sendSuccess(req, res, { question }, 201);
}

// DPP
export async function generateDppController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const dpp = await dppService.generateDpp({ userId, ...req.body });
  sendSuccess(req, res, { dpp }, 201);
}

export async function listDppsController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const dpps = await dppService.listDpps(userId);
  sendSuccess(req, res, { dpps });
}

export async function getDppController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const dpp = await dppService.getDpp(userId, getParam(req, 'id'));
  sendSuccess(req, res, { dpp });
}

export async function submitDppController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const dpp = await dppService.submitDpp(userId, getParam(req, 'id'), req.body.answers);
  sendSuccess(req, res, { dpp });
}

// Mock Tests & Timed Attempts
export async function listMockTestsController(req: Request, res: Response) {
  requireUserId(req);
  const examId = typeof req.query.examId === 'string' ? req.query.examId : undefined;
  const testKind = typeof req.query.testKind === 'string' ? (req.query.testKind as never) : undefined;
  const mockTests = await mockTestService.listMockTests(examId, testKind);
  sendSuccess(req, res, { mockTests });
}

export async function createMockTestController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const mockTest = await mockTestService.createMockTest({ userId, ...req.body });
  sendSuccess(req, res, { mockTest }, 201);
}

export async function getMockTestInstructionsController(req: Request, res: Response) {
  requireUserId(req);
  const mockTest = await mockTestService.getMockTestInstructions(getParam(req, 'id'));
  sendSuccess(req, res, { mockTest });
}

export async function startAttemptController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const attempt = await mockTestService.startAttempt({ userId, ...req.body });
  sendSuccess(req, res, { attempt }, 201);
}

export async function listAttemptsController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const attempts = await mockTestService.listAttempts(userId);
  sendSuccess(req, res, { attempts });
}

export async function getAttemptController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const attempt = await mockTestService.getAttempt(userId, getParam(req, 'id'));
  sendSuccess(req, res, { attempt });
}

export async function saveAttemptResponseController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const result = await mockTestService.saveResponse(userId, getParam(req, 'id'), req.body);
  sendSuccess(req, res, result);
}

export async function submitAttemptController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const attempt = await mockTestService.submitAttempt(userId, getParam(req, 'id'), req.body);
  sendSuccess(req, res, { attempt });
}

// Collections, Bookmarks, Incorrect Questions & Analytics
export async function listCollectionsController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const collections = await questionBankService.listCollections(userId);
  sendSuccess(req, res, { collections });
}

export async function createCollectionController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const collection = await questionBankService.createCollection(
    userId,
    req.body.name,
    req.body.description,
  );
  sendSuccess(req, res, { collection }, 201);
}

export async function listBookmarksController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const bookmarks = await questionBankService.listBookmarks(userId);
  sendSuccess(req, res, { bookmarks });
}

export async function bookmarkQuestionController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const bookmark = await questionBankService.bookmarkQuestion({ userId, ...req.body });
  sendSuccess(req, res, { bookmark }, 201);
}

export async function deleteBookmarkController(req: Request, res: Response) {
  const userId = requireUserId(req);
  await questionBankService.deleteBookmark(userId, getParam(req, 'questionId'));
  sendSuccess(req, res, { deleted: true });
}

export async function listIncorrectQuestionsController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const items = await questionBankService.listIncorrectQuestions(userId);
  sendSuccess(req, res, { items });
}

export async function updateIncorrectQuestionController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const item = await questionBankService.updateIncorrectQuestion(
    userId,
    getParam(req, 'id'),
    req.body,
  );
  sendSuccess(req, res, { item });
}

export async function getExamAnalyticsController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const analytics = await mockTestService.getPerformanceAnalytics(userId);
  sendSuccess(req, res, { analytics });
}

export async function generateQuestionSetController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const result = await questionGeneratorService.generateQuestionSet({
    userId,
    ...req.body,
  });
  sendSuccess(req, res, result, 201);
}

export async function listGenerationBatchesController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const batches = await questionGeneratorService.listBatches(userId);
  sendSuccess(req, res, { batches });
}

export async function getGenerationBatchController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const result = await questionGeneratorService.getBatch(userId, getParam(req, 'id'));
  sendSuccess(req, res, result);
}

export async function checkQuestionAnswerController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const feedback = await questionGeneratorService.checkQuestionAnswer(
    userId,
    getParam(req, 'id'),
    req.body.answer,
  );
  sendSuccess(req, res, { feedback });
}

export async function reportQuestionController(req: Request, res: Response) {
  requireUserId(req);
  const question = await questionGeneratorService.reportQuestion(
    getParam(req, 'id'),
    req.body.reason,
  );
  sendSuccess(req, res, { question });
}
