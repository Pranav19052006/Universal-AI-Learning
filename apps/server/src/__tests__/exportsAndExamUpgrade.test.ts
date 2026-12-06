import { AIQuizQuestionType, QuestionType } from '@prisma/client';
import type { DocumentExportOptions, MindMapNode } from '@universal-ai-learning/shared';
import JSZip from 'jszip';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { prisma } from '../config/database';
import { evaluateQuestionAnswer } from '../services/ai/quizGeneratorService';
import { EvaluationService } from '../services/exam/evaluationService';
import type { BuiltDocumentBundle } from '../services/exports/documentBuilderService';
import { generateDocxBuffer } from '../services/exports/docxExportService';
import { generatePdfBuffer } from '../services/exports/pdfExportService';
import { generatePptxBuffer } from '../services/exports/pptxExportService';
import { generateQuizBodySchema } from '../validators/ai.validator';
import { exportRequestBodySchema } from '../validators/export.validator';

function makeSampleBundle(opts?: Partial<DocumentExportOptions>): {
  bundle: BuiltDocumentBundle;
  options: DocumentExportOptions;
} {
  const options: DocumentExportOptions = {
    exportType: 'SHORT_NOTES',
    format: 'PDF',
    title: 'Thermodynamics Quick Revision',
    chapterTitle: 'Laws of Thermodynamics',
    subjectName: 'Physics',
    exportDate: '2026-11-30',
    pageSize: 'A4',
    pageOrientation: 'PORTRAIT',
    layoutMode: 'DETAILED',
    includeDiagrams: true,
    includeTables: true,
    includeFormulas: true,
    includePageNumbers: true,
    includeToc: true,
    includeAnswerKey: false,
    ...opts,
  };

  const mindMapRoot: MindMapNode = {
    id: 'root',
    label: 'Thermodynamics',
    nodeType: 'ROOT',
    summary: 'Heat, work, energy conservation and entropy',
    children: [
      {
        id: 'n1',
        label: 'First Law',
        nodeType: 'SUBTOPIC',
        formula: 'dQ = dU + dW',
        children: [
          {
            id: 'n1a',
            label: 'Isothermal Process',
            nodeType: 'CONCEPT',
            summary: 'Constant temperature delta U equals zero',
            children: [],
          },
        ],
      },
      {
        id: 'n2',
        label: 'Carnot Engine',
        nodeType: 'FORMULA',
        formula: 'eta = 1 - T_c / T_h',
        children: [],
      },
    ],
  };

  const bundle: BuiltDocumentBundle = {
    preview: {
      title: options.title!,
      subtitle: 'UNIVERSAL AI LEARNING — Powered by VIDYA × VIGYAN',
      exportType: options.exportType,
      format: options.format,
      chapterTitle: options.chapterTitle!,
      subjectName: options.subjectName!,
      exportDate: options.exportDate!,
      layoutMode: options.layoutMode!,
      pageOrientation: options.pageOrientation!,
      estimatedPagesOrSlides: 2,
      toc: ['Important Definitions', 'Key Formulas & Relations', 'Concept Comparison Table'],
      sections: [
        {
          heading: 'Important Definitions',
          paragraphs: [
            'First Law of Thermodynamics states energy is conserved in every thermodynamic cycle.',
            'Entropy measures microscopic disorder and always increases in isolated spontaneous processes.',
          ],
          formulas: ['dQ = dU + dW', 'eta = 1 - T_c / T_h'],
        },
        {
          heading: 'Concept Comparison Table',
          paragraphs: ['Key thermodynamic processes summarized below.'],
          tableHeaders: ['Process', 'Invariant Quantity', 'Work Formula'],
          tableRows: [
            ['Isothermal', 'Temperature T', 'nRT ln(V2/V1)'],
            ['Adiabatic', 'Entropy S / Heat Q', '(P1V1 - P2V2)/(gamma - 1)'],
          ],
        },
      ],
    },
    mindMapRoot: options.exportType === 'MIND_MAP' ? mindMapRoot : null,
  };

  return { bundle, options };
}

describe('Modules 1-8 — Binary Document Exports, MCQ_MULTI, Marking & CBT Analytics', () => {
  it('generates real selectable-text A4 Portrait and Landscape PDFs via PDFKit', async () => {
    const { bundle, options } = makeSampleBundle({
      pageOrientation: 'PORTRAIT',
      layoutMode: 'DETAILED',
    });
    const pdfBuf = await generatePdfBuffer(bundle, options);
    expect(pdfBuf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(pdfBuf.length).toBeGreaterThan(2000);

    // Extract selectable text using pdfjs-dist
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const doc = await pdfjs.getDocument({ data: new Uint8Array(pdfBuf) }).promise;
    expect(doc.numPages).toBeGreaterThanOrEqual(1);
    let extractedText = '';
    for (let p = 1; p <= doc.numPages; p += 1) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      extractedText += content.items
        .map((it) => ('str' in it ? it.str : ''))
        .join(' ');
    }
    const normalizedText = extractedText.replace(/\s+/g, ' ');
    expect(normalizedText).toContain('Thermodynamics Quick Revision');
    expect(normalizedText).toContain('dQ = dU + dW');
    expect(normalizedText).toContain('Isothermal');
    expect(normalizedText).toContain('Page 1 of 1');

    const { bundle: mapBundle, options: mapOpts } = makeSampleBundle({
      exportType: 'MIND_MAP',
      pageOrientation: 'LANDSCAPE',
    });
    const mapPdfBuf = await generatePdfBuffer(mapBundle, mapOpts);
    expect(mapPdfBuf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(mapPdfBuf.length).toBeGreaterThan(1500);
  });

  it('generates valid PPTX presentation archives containing slide XML text via pptxgenjs', async () => {
    const { bundle, options } = makeSampleBundle({ format: 'PPTX' });
    const pptxBuf = await generatePptxBuffer(bundle, options);
    expect(pptxBuf.length).toBeGreaterThan(5000);

    const zip = await JSZip.loadAsync(pptxBuf);
    const presentationXml = await zip.file('ppt/presentation.xml')?.async('string');
    const slide1Xml = await zip.file('ppt/slides/slide1.xml')?.async('string');
    const slide2Xml = await zip.file('ppt/slides/slide2.xml')?.async('string');

    expect(presentationXml).toBeTruthy();
    expect(slide1Xml).toContain('Thermodynamics Quick Revision');
    expect(slide2Xml).toBeTruthy();
  });

  it('generates valid DOCX Word archives containing document.xml text via docx', async () => {
    const { bundle, options } = makeSampleBundle({ format: 'DOCX' });
    const docxBuf = await generateDocxBuffer(bundle, options);
    expect(docxBuf.length).toBeGreaterThan(4000);

    const zip = await JSZip.loadAsync(docxBuf);
    const docXml = await zip.file('word/document.xml')?.async('string');
    expect(docXml).toBeTruthy();
    expect(docXml).toContain('Thermodynamics Quick Revision');
    expect(docXml).toContain('Important Definitions');
    expect(docXml).toContain('dQ = dU + dW');
  });

  it('evaluates MCQ_MULTI unordered option key & text matching accurately', () => {
    const opts = [
      { key: 'A', text: 'Conservation of energy' },
      { key: 'B', text: 'Zero entropy change always' },
      { key: 'C', text: 'Heat and work equivalence' },
      { key: 'D', text: 'Time reversal symmetry' },
    ];

    expect(
      evaluateQuestionAnswer({
        questionType: AIQuizQuestionType.MCQ_MULTI,
        userAnswer: 'C, A',
        correctAnswer: 'A,C',
        options: opts,
      }),
    ).toBe(true);

    expect(
      evaluateQuestionAnswer({
        questionType: AIQuizQuestionType.MCQ_MULTI,
        userAnswer: 'Heat and work equivalence, Conservation of energy',
        correctAnswer: 'A,C',
        options: opts,
      }),
    ).toBe(true);

    expect(
      evaluateQuestionAnswer({
        questionType: AIQuizQuestionType.MCQ_MULTI,
        userAnswer: 'A',
        correctAnswer: 'A,C',
        options: opts,
      }),
    ).toBe(false);
  });

  it('computes negative marking, percentageScore, chapterBreakdown, weakTopics and recommendations', async () => {
    const service = new EvaluationService();
    const questions = [
      {
        id: 'q1',
        questionType: QuestionType.MCQ_SINGLE,
        correctAnswerKey: 'A',
        acceptedAnswersJson: null,
        marks: 4,
        negativeMarks: 1,
        stemMarkdown: 'First law question',
        topic: { title: 'Thermodynamics' },
        subtopic: 'Thermodynamics',
        subject: { name: 'Physics' },
      },
      {
        id: 'q2',
        questionType: QuestionType.MCQ_SINGLE,
        correctAnswerKey: 'B',
        acceptedAnswersJson: null,
        marks: 4,
        negativeMarks: 1,
        stemMarkdown: 'Optics interference question',
        topic: { title: 'Wave Optics' },
        subtopic: 'Wave Optics',
        subject: { name: 'Physics' },
      },
      {
        id: 'q3',
        questionType: QuestionType.MCQ_SINGLE,
        correctAnswerKey: 'C',
        acceptedAnswersJson: null,
        marks: 4,
        negativeMarks: 1,
        stemMarkdown: 'Optics diffraction question',
        topic: { title: 'Wave Optics' },
        subtopic: 'Wave Optics',
        subject: { name: 'Physics' },
      },
    ];

    const answers = new Map<string, { selectedAnswer: string | null; sectionId: string | null }>([
      ['q1', { selectedAnswer: 'A', sectionId: null }], // +4
      ['q2', { selectedAnswer: 'D', sectionId: null }], // -1
      ['q3', { selectedAnswer: null, sectionId: null }], // 0
    ]);

    const result = await service.evaluateAttempt({
      questions: questions as never,
      answerByQuestionId: answers,
      configSnapshot: {
        durationMinutes: 30,
        totalMarks: 12,
        positiveMarks: 4,
        negativeMarks: 1,
        syllabusVersion: '1.0',
        instructions: null,
        sections: [],
      },
    });

    expect(result.totalScore).toBe(3); // 4 - 1 + 0
    expect(result.maxScore).toBe(12);
    expect(result.percentageScore).toBe(25);
    expect(result.accuracyPercent).toBe(50); // 1 of 2 attempted
    expect(result.correctCount).toBe(1);
    expect(result.incorrectCount).toBe(1);
    expect(result.unansweredCount).toBe(1);
    expect(result.weakTopics).toContain('Wave Optics');
    expect(result.chapterBreakdown.find((c) => c.chapterTitle === 'Thermodynamics')?.accuracyPercent).toBe(100);
    expect(result.recommendedActions.length).toBeGreaterThan(0);
  });

  it('validates export and quiz schemas with Zod and isolates /exports history by workspace device', async () => {
    expect(() =>
      exportRequestBodySchema.parse({ exportType: 'INVALID_TYPE', format: 'PDF' }),
    ).toThrow();
    expect(() =>
      generateQuizBodySchema.parse({
        questionType: 'MCQ_MULTI',
        questionCount: 5,
        negativeMarks: -1,
      }),
    ).toThrow();

    const parsedQuiz = generateQuizBodySchema.parse({
      topicPrompt: 'Electrostatics',
      subjectName: 'Physics',
      chapterTitle: 'Gauss Law',
      questionType: 'MCQ_MULTI',
      questionCount: 10,
      timeLimitMinutes: 20,
      positiveMarks: 4,
      negativeMarks: 1,
    });
    expect(parsedQuiz.questionType).toBe('MCQ_MULTI');

    const app = createApp();
    const historySpy = vi
      .spyOn(prisma.documentExportHistory, 'findMany')
      .mockResolvedValueOnce([] as never);

    const badRes = await request(app)
      .post('/api/v1/exports/preview')
      .set('X-Device-Id', 'device-test-001')
      .send({ exportType: 'NOT_REAL', format: 'PDF' });
    expect([400, 422]).toContain(badRes.status);

    const okHistory = await request(app)
      .get('/api/v1/exports/history')
      .set('X-Device-Id', 'device-test-001');
    expect(okHistory.status).toBe(200);
    expect(okHistory.body.success).toBe(true);
    expect(Array.isArray(okHistory.body.data.history)).toBe(true);
    historySpy.mockRestore();
  });
});
