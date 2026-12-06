import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { Router } from 'express';
import {
  aiStatusController,
  aiUsageDashboardController,
  bookmarkMessageController,
  deleteConversationController,
  deleteFlashcardDeckController,
  deleteMindMapController,
  deleteNoteController,
  deleteQuizController,
  documentChatAskController,
  generateFlashcardsController,
  generateMindMapController,
  generateNoteController,
  generateQuizController,
  generateRevisionPlanController,
  getConversationController,
  getFlashcardDeckController,
  getMindMapController,
  getNoteController,
  getQuizController,
  lectureStudyPackController,
  listConversationsController,
  listFlashcardDecksController,
  listMindMapsController,
  listNotesController,
  listQuizzesController,
  listRevisionItemsController,
  prepareWeeklyTestController,
  regenerateMindMapBranchController,
  regenerateNoteSectionController,
  submitQuizController,
  testAiProviderController,
  toggleSavedConversationController,
  tutorAskController,
  updateAiPreferencesController,
  updateFlashcardMasteryController,
  updateNoteController,
  updateRevisionItemStatusController,
} from '../controllers/ai.controller';
import { resolveDeviceWorkspace } from '../middleware/auth';
import { aiRateLimiter } from '../middleware/security';
import { validateRequest } from '../middleware/validate';
import {
  aiIdParamSchema,
  bookmarkMessageBodySchema,
  documentChatAskBodySchema,
  generateFlashcardsBodySchema,
  generateMindMapBodySchema,
  generateNoteBodySchema,
  generateQuizBodySchema,
  generateRevisionBodySchema,
  lectureStudyPackBodySchema,
  prepareWeeklyTestBodySchema,
  regenerateMindMapBranchBodySchema,
  regenerateNoteSectionBodySchema,
  submitQuizBodySchema,
  testAiProviderBodySchema,
  toggleSavedConversationBodySchema,
  tutorAskBodySchema,
  tutorListQuerySchema,
  updateAiPreferencesBodySchema,
  updateFlashcardMasteryBodySchema,
  updateNoteBodySchema,
  updateRevisionItemBodySchema,
} from '../validators/ai.validator';

export const aiRouter = Router();

function asyncRoute(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>,
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

aiRouter.use(resolveDeviceWorkspace);

// Status, Multi-AI Preferences, Usage & Provider Test
aiRouter.get('/status', asyncRoute(aiStatusController));
aiRouter.put(
  '/preferences',
  validateRequest({ body: updateAiPreferencesBodySchema }),
  asyncRoute(updateAiPreferencesController),
);
aiRouter.get('/usage', asyncRoute(aiUsageDashboardController));
aiRouter.post(
  '/test-provider',
  aiRateLimiter,
  validateRequest({ body: testAiProviderBodySchema }),
  asyncRoute(testAiProviderController),
);

// AI Doubt Tutor & Saved Conversations
aiRouter.post(
  '/tutor/ask',
  aiRateLimiter,
  validateRequest({ body: tutorAskBodySchema }),
  asyncRoute(tutorAskController),
);
aiRouter.get(
  '/conversations',
  validateRequest({ query: tutorListQuerySchema }),
  asyncRoute(listConversationsController),
);
aiRouter.get(
  '/conversations/:id',
  validateRequest({ params: aiIdParamSchema }),
  asyncRoute(getConversationController),
);
aiRouter.patch(
  '/conversations/:id/save',
  validateRequest({ params: aiIdParamSchema, body: toggleSavedConversationBodySchema }),
  asyncRoute(toggleSavedConversationController),
);
aiRouter.delete(
  '/conversations/:id',
  validateRequest({ params: aiIdParamSchema }),
  asyncRoute(deleteConversationController),
);
aiRouter.patch(
  '/messages/:id/bookmark',
  validateRequest({ params: aiIdParamSchema, body: bookmarkMessageBodySchema }),
  asyncRoute(bookmarkMessageController),
);

// AI Notes & Lecture Study Pack
aiRouter.post(
  '/lecture-study-pack',
  aiRateLimiter,
  validateRequest({ body: lectureStudyPackBodySchema }),
  asyncRoute(lectureStudyPackController),
);
aiRouter.post(
  '/notes/generate',
  aiRateLimiter,
  validateRequest({ body: generateNoteBodySchema }),
  asyncRoute(generateNoteController),
);
aiRouter.get('/notes', asyncRoute(listNotesController));
aiRouter.get('/notes/:id', validateRequest({ params: aiIdParamSchema }), asyncRoute(getNoteController));
aiRouter.patch(
  '/notes/:id',
  validateRequest({ params: aiIdParamSchema, body: updateNoteBodySchema }),
  asyncRoute(updateNoteController),
);
aiRouter.post(
  '/notes/:id/regenerate-section',
  aiRateLimiter,
  validateRequest({ params: aiIdParamSchema, body: regenerateNoteSectionBodySchema }),
  asyncRoute(regenerateNoteSectionController),
);
aiRouter.delete('/notes/:id', validateRequest({ params: aiIdParamSchema }), asyncRoute(deleteNoteController));

// AI Mind Maps
aiRouter.post(
  '/mind-maps/generate',
  aiRateLimiter,
  validateRequest({ body: generateMindMapBodySchema }),
  asyncRoute(generateMindMapController),
);
aiRouter.get('/mind-maps', asyncRoute(listMindMapsController));
aiRouter.get('/mind-maps/:id', validateRequest({ params: aiIdParamSchema }), asyncRoute(getMindMapController));
aiRouter.post(
  '/mind-maps/:id/regenerate-branch',
  aiRateLimiter,
  validateRequest({ params: aiIdParamSchema, body: regenerateMindMapBranchBodySchema }),
  asyncRoute(regenerateMindMapBranchController),
);
aiRouter.delete(
  '/mind-maps/:id',
  validateRequest({ params: aiIdParamSchema }),
  asyncRoute(deleteMindMapController),
);

// AI Flashcards
aiRouter.post(
  '/flashcards/generate',
  aiRateLimiter,
  validateRequest({ body: generateFlashcardsBodySchema }),
  asyncRoute(generateFlashcardsController),
);
aiRouter.get('/flashcards/decks', asyncRoute(listFlashcardDecksController));
aiRouter.get(
  '/flashcards/decks/:id',
  validateRequest({ params: aiIdParamSchema }),
  asyncRoute(getFlashcardDeckController),
);
aiRouter.patch(
  '/flashcards/:id/mastery',
  validateRequest({ params: aiIdParamSchema, body: updateFlashcardMasteryBodySchema }),
  asyncRoute(updateFlashcardMasteryController),
);
aiRouter.delete(
  '/flashcards/decks/:id',
  validateRequest({ params: aiIdParamSchema }),
  asyncRoute(deleteFlashcardDeckController),
);

// AI Quiz Generator & 7-Day Weekly Test
aiRouter.post(
  '/quizzes/generate',
  aiRateLimiter,
  validateRequest({ body: generateQuizBodySchema }),
  asyncRoute(generateQuizController),
);
aiRouter.post(
  '/weekly-test/prepare',
  aiRateLimiter,
  validateRequest({ body: prepareWeeklyTestBodySchema }),
  asyncRoute(prepareWeeklyTestController),
);
aiRouter.get('/quizzes', asyncRoute(listQuizzesController));
aiRouter.get('/quizzes/:id', validateRequest({ params: aiIdParamSchema }), asyncRoute(getQuizController));
aiRouter.post(
  '/quizzes/:id/submit',
  validateRequest({ params: aiIdParamSchema, body: submitQuizBodySchema }),
  asyncRoute(submitQuizController),
);
aiRouter.delete(
  '/quizzes/:id',
  validateRequest({ params: aiIdParamSchema }),
  asyncRoute(deleteQuizController),
);

// Document Chat (RAG)
aiRouter.post(
  '/document-chat/ask',
  aiRateLimiter,
  validateRequest({ body: documentChatAskBodySchema }),
  asyncRoute(documentChatAskController),
);

// Revision Assistant
aiRouter.get('/revision', asyncRoute(listRevisionItemsController));
aiRouter.post(
  '/revision/generate',
  aiRateLimiter,
  validateRequest({ body: generateRevisionBodySchema }),
  asyncRoute(generateRevisionPlanController),
);
aiRouter.patch(
  '/revision/:id',
  validateRequest({ params: aiIdParamSchema, body: updateRevisionItemBodySchema }),
  asyncRoute(updateRevisionItemStatusController),
);
