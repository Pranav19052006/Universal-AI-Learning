import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { aiProvider } from '../services/ai/aiProvider';

describe('AI Question Generator & Question Feedback (Real MySQL)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('generates multi-type AI questions, persists batch, checks answers into mistake bank, and supports reporting', async () => {
    const app = createApp();
    const deviceId = `qgen_workspace_test_${Date.now()}`;

    vi.spyOn(aiProvider, 'isConfigured').mockReturnValue(true);
    vi.spyOn(aiProvider, 'generateStructured').mockResolvedValue({
      data: {
        questions: [
          {
            questionType: 'ASSERTION_REASON',
            difficulty: 'MEDIUM',
            stemMarkdown:
              'Assertion (A): Net electric flux through a closed Gaussian surface depends only on enclosed charge.\nReason (R): $E \\propto 1/r^2$ in vacuum.',
            options: [
              { optionKey: 'A', optionText: 'Both A and R are true and R explains A', isCorrect: true },
              { optionKey: 'B', optionText: 'Both A and R are true but R does not explain A', isCorrect: false },
              { optionKey: 'C', optionText: 'A is true, R is false', isCorrect: false },
              { optionKey: 'D', optionText: 'A is false, R is true', isCorrect: false },
            ],
            correctAnswerKey: 'A',
            explanationMarkdown: "By Gauss's Law, $\\Phi = q_{enc}/\\varepsilon_0$.",
            subtopic: 'Gauss Law',
          },
          {
            questionType: 'INTEGER',
            difficulty: 'MEDIUM',
            stemMarkdown: 'Find the net flux units when $q = 4\\varepsilon_0$.',
            options: [],
            correctAnswerKey: '4',
            explanationMarkdown: 'Divide $4\\varepsilon_0$ by $\\varepsilon_0$ to get 4.',
            subtopic: 'Electric Flux',
          },
        ],
      },
      rawText: '{}',
      providerUsed: 'gemini',
      modelUsed: 'gemini-3-flash-preview',
      inputTokens: 120,
      outputTokens: 180,
      latencyMs: 250,
    });

    const genRes = await request(app)
      .post('/api/v1/exams/generator/generate')
      .set('X-Device-Id', deviceId)
      .send({
        customExamName: 'JEE Main',
        subjectName: 'Physics',
        chapters: ['Electrostatics'],
        topics: ['Gauss Law'],
        questionCount: 2,
        difficultyMode: 'MEDIUM',
        questionTypes: ['ASSERTION_REASON', 'INTEGER'],
        sourceMode: 'AI_GENERATED',
        focusMode: 'CONCEPTUAL_APPLICATION',
      });

    expect(genRes.status).toBe(201);
    expect(genRes.body.data.questions).toHaveLength(2);
    expect(genRes.body.data.questions[0].isAiGenerated).toBe(true);
    expect(genRes.body.data.questions[0].isPyq).toBe(false);
    expect(genRes.body.data.questions[0].verificationStatus).toBe('AI_GENERATED');

    const batchId = genRes.body.data.batch.id as string;
    const batchesRes = await request(app)
      .get('/api/v1/exams/generator/batches')
      .set('X-Device-Id', deviceId);
    expect(batchesRes.status).toBe(200);
    expect(batchesRes.body.data.batches.some((b: { id: string }) => b.id === batchId)).toBe(true);

    const integerQuestionId = genRes.body.data.questions[1].id as string;
    const wrongCheck = await request(app)
      .post(`/api/v1/exams/questions/${integerQuestionId}/check`)
      .set('X-Device-Id', deviceId)
      .send({ answer: '9' });
    expect(wrongCheck.status).toBe(200);
    expect(wrongCheck.body.data.feedback.isCorrect).toBe(false);
    expect(wrongCheck.body.data.feedback.addedToMistakeBank).toBe(true);

    const reportRes = await request(app)
      .post(`/api/v1/exams/questions/${integerQuestionId}/report`)
      .set('X-Device-Id', deviceId)
      .send({ reason: 'Units should be explicitly stated in stem.' });
    expect(reportRes.status).toBe(200);
    expect(reportRes.body.data.question.isFlaggedIncorrect).toBe(true);
  });

  it('never fabricates PYQs when VERIFIED_PYQ filter matches zero repository questions', async () => {
    const app = createApp();
    const deviceId = `qgen_pyq_empty_test_${Date.now()}`;

    const res = await request(app)
      .post('/api/v1/exams/generator/generate')
      .set('X-Device-Id', deviceId)
      .send({
        customExamName: 'UPSC',
        subjectName: 'NonExistentTestSubject999',
        chapters: ['MissingChapter999'],
        topics: ['NonExistentTopic999'],
        questionCount: 5,
        difficultyMode: 'MEDIUM',
        questionTypes: ['MCQ_SINGLE'],
        sourceMode: 'VERIFIED_PYQ',
        focusMode: 'EXAM_PATTERN',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.questions).toHaveLength(0);
    expect(res.body.data.notes).toContain('No verified PYQs');
  });
});
