import type {
  DocumentExportOptions,
  DocumentPreviewDTO,
  DocumentPreviewSection,
  MindMapNode,
  NoteSection,
} from '@universal-ai-learning/shared';
import { formatStudentPlainText, latexToUnicode } from '@universal-ai-learning/shared';
import { prisma } from '../../config/database';
import { AppError } from '../../utils/AppError';

function extractFormulasFromText(text: string): string[] {
  const formulas: string[] = [];
  const lines = text.split(/\r?\n/);
  for (const line of lines) {
    const t = line.trim();
    if (!t) continue;
    if (
      t.includes('=') &&
      t.length <= 180 &&
      /[+\-*/^_{}\\]|\b(?:Formula|Eq\.?|Equation)\b/i.test(t)
    ) {
      const cleaned = formatStudentPlainText(t);
      if (cleaned) formulas.push(cleaned);
    }
  }
  return Array.from(new Set(formulas)).slice(0, 12);
}

function flattenMindMapRows(
  node: MindMapNode,
  depth = 0,
  out: string[][] = [],
): string[][] {
  if (out.length >= 160) return out;
  const indent = depth === 0 ? '' : `${'  '.repeat(depth)}→ `;
  out.push([
    `Level ${depth}`,
    formatStudentPlainText(node.nodeType).replace(/_/g, ' '),
    `${indent}${formatStudentPlainText(node.label)}`,
    [
      node.summary ? formatStudentPlainText(node.summary) : '',
      node.formula ? `Formula: ${latexToUnicode(node.formula)}` : '',
      node.example ? `Example: ${formatStudentPlainText(node.example)}` : '',
    ]
      .filter(Boolean)
      .join(' | '),
  ]);
  for (const child of node.children ?? []) {
    flattenMindMapRows(child, depth + 1, out);
  }
  return out;
}

export interface BuiltDocumentBundle {
  preview: DocumentPreviewDTO;
  mindMapRoot?: MindMapNode | null;
}

export class DocumentBuilderService {
  async buildForUser(
    userId: string,
    opts: DocumentExportOptions,
  ): Promise<BuiltDocumentBundle> {
    const layoutMode = opts.layoutMode ?? 'DETAILED';
    const pageOrientation = opts.pageOrientation ?? 'PORTRAIT';
    const exportDate = opts.exportDate?.trim() || new Date().toISOString().slice(0, 10);
    const includeFormulas = opts.includeFormulas !== false;
    const includeTables = opts.includeTables !== false;
    const includeDiagrams = opts.includeDiagrams !== false;
    const includeToc = opts.includeToc ?? layoutMode === 'DETAILED';

    let resolvedTitle = opts.title?.trim() || '';
    let resolvedSubject = opts.subjectName?.trim() || 'General Studies';
    let resolvedChapter = opts.chapterTitle?.trim() || '';
    let subtitle = 'UNIVERSAL AI LEARNING — Powered by VIDYA × VIGYAN';
    let mindMapRoot: MindMapNode | null = null;
    const sections: DocumentPreviewSection[] = [];

    if (
      opts.exportType === 'FULL_CHAPTER_NOTES' ||
      opts.exportType === 'SHORT_NOTES' ||
      opts.exportType === 'REVISION_NOTES' ||
      opts.exportType === 'FORMULA_SHEET'
    ) {
      const note = opts.sourceId
        ? await prisma.generatedNote.findFirst({
            where: { id: opts.sourceId, userId },
            include: { subject: true },
          })
        : await prisma.generatedNote.findFirst({
            where: { userId },
            orderBy: { updatedAt: 'desc' },
            include: { subject: true },
          });

      if (!note) {
        throw new AppError(
          404,
          'NOT_FOUND',
          'No generated notes found to export. Generate a note first.',
        );
      }

      resolvedTitle = resolvedTitle || note.title;
      resolvedSubject = opts.subjectName?.trim() || note.subject?.name || resolvedSubject;
      resolvedChapter = resolvedChapter || note.title;
      subtitle = `Format: ${note.noteFormat.replace(/_/g, ' ')}`;

      const noteSections = Array.isArray(note.sectionsJson)
        ? (note.sectionsJson as unknown as NoteSection[])
        : [];

      const activeSections =
        noteSections.length > 0
          ? noteSections.slice(0, 80)
          : [
              {
                id: 'sec-1',
                heading: note.title,
                body: note.contentMarkdown,
                sourceBacked: false,
                pageRefs: [],
              },
            ];

      for (const sec of activeSections) {
        const cleanedBody = formatStudentPlainText(sec.body);
        const rawParagraphs = cleanedBody
          .split(/\n{2,}/)
          .map((p) => p.trim())
          .filter(Boolean);
        const paragraphs =
          layoutMode === 'COMPACT' ? rawParagraphs.slice(0, 3) : rawParagraphs;

        const formulas = includeFormulas ? extractFormulasFromText(sec.body) : [];
        sections.push({
          heading: formatStudentPlainText(sec.heading),
          paragraphs,
          formulas: formulas.length > 0 ? formulas : undefined,
        });
      }
    } else if (opts.exportType === 'MIND_MAP') {
      const mapRow = opts.sourceId
        ? await prisma.mindMap.findFirst({
            where: { id: opts.sourceId, userId },
            include: { subject: true },
          })
        : await prisma.mindMap.findFirst({
            where: { userId },
            orderBy: { updatedAt: 'desc' },
            include: { subject: true },
          });

      if (!mapRow) {
        throw new AppError(
          404,
          'NOT_FOUND',
          'No mind map found to export. Generate a mind map first.',
        );
      }

      mindMapRoot = mapRow.rootNodeJson as unknown as MindMapNode;
      resolvedTitle = resolvedTitle || `Mind Map: ${mapRow.title}`;
      resolvedSubject = opts.subjectName?.trim() || mapRow.subject?.name || resolvedSubject;
      resolvedChapter = resolvedChapter || mapRow.title;
      subtitle = 'Hierarchical Concept & Branch Map';

      if (includeDiagrams && mindMapRoot) {
        sections.push({
          heading: `Concept Tree: ${formatStudentPlainText(mindMapRoot.label)}`,
          paragraphs: [
            mindMapRoot.summary
              ? formatStudentPlainText(mindMapRoot.summary)
              : 'Visual hierarchical overview of chapter branches.',
          ],
          ...(includeTables
            ? {
                tableHeaders: ['Level', 'Type', 'Branch / Concept', 'Details & Formula'],
                tableRows: flattenMindMapRows(mindMapRoot),
              }
            : {}),
        });
      }

      for (const branch of mindMapRoot?.children ?? []) {
        const branchBullets = (branch.children ?? []).map(
          (c) =>
            `• ${formatStudentPlainText(c.label)}${c.summary ? `: ${formatStudentPlainText(c.summary)}` : ''}${c.formula ? ` [Formula: ${latexToUnicode(c.formula)}]` : ''}`,
        );
        sections.push({
          heading: `${formatStudentPlainText(branch.label)}`,
          paragraphs: [
            ...(branch.summary ? [formatStudentPlainText(branch.summary)] : []),
            ...(layoutMode === 'COMPACT' ? branchBullets.slice(0, 6) : branchBullets),
          ],
          formulas:
            includeFormulas && branch.formula ? [latexToUnicode(branch.formula)] : undefined,
        });
      }
    } else if (opts.exportType === 'FLASHCARDS') {
      const deck = opts.sourceId
        ? await prisma.flashcardDeck.findFirst({
            where: { id: opts.sourceId, userId },
            include: { subject: true, cards: true },
          })
        : await prisma.flashcardDeck.findFirst({
            where: { userId },
            orderBy: { updatedAt: 'desc' },
            include: { subject: true, cards: true },
          });

      if (!deck) {
        throw new AppError(
          404,
          'NOT_FOUND',
          'No flashcard deck found to export. Generate flashcards first.',
        );
      }

      resolvedTitle = resolvedTitle || `Flashcards: ${deck.title}`;
      resolvedSubject = opts.subjectName?.trim() || deck.subject?.name || resolvedSubject;
      resolvedChapter = resolvedChapter || deck.title;
      subtitle = `${deck.cards.length} Spaced-Repetition Cards • Difficulty: ${deck.difficulty}`;

      const cards = deck.cards.slice(0, 200);
      if (includeTables) {
        sections.push({
          heading: 'Flashcard Study Matrix',
          paragraphs: ['Review Front prompts and verify against Back answers.'],
          tableHeaders: ['#', 'Prompt (Front)', 'Answer (Back)', 'Status'],
          tableRows: cards.map((c, idx) => [
            String(idx + 1),
            formatStudentPlainText(c.frontQuestion),
            formatStudentPlainText(c.backAnswer),
            c.masteryStatus,
          ]),
        });
      }
      if (layoutMode === 'DETAILED') {
        for (let i = 0; i < cards.length; i += 10) {
          const slice = cards.slice(i, i + 10);
          sections.push({
            heading: `Cards ${i + 1} – ${i + slice.length}`,
            paragraphs: slice.map(
              (c, j) =>
                `Card ${i + j + 1}: ${formatStudentPlainText(c.frontQuestion)}\nAnswer: ${formatStudentPlainText(c.backAnswer)}${c.explanation ? `\nExplanation: ${formatStudentPlainText(c.explanation)}` : ''}`,
            ),
          });
        }
      }
    } else if (
      opts.exportType === 'PRACTICE_QUESTIONS' ||
      opts.exportType === 'MCQ_QUESTION_PAPER' ||
      opts.exportType === 'ANSWER_KEY_SOLUTIONS'
    ) {
      const quiz = opts.sourceId
        ? await prisma.generatedQuiz.findFirst({
            where: { id: opts.sourceId, userId },
            include: {
              subject: true,
              questions: { orderBy: { sortOrder: 'asc' } },
            },
          })
        : await prisma.generatedQuiz.findFirst({
            where: { userId },
            orderBy: { updatedAt: 'desc' },
            include: {
              subject: true,
              questions: { orderBy: { sortOrder: 'asc' } },
            },
          });

      if (!quiz) {
        throw new AppError(
          404,
          'NOT_FOUND',
          'No quiz or practice question set found to export.',
        );
      }

      const qs = quiz.questions.slice(0, 150);
      resolvedTitle =
        resolvedTitle ||
        (opts.exportType === 'ANSWER_KEY_SOLUTIONS'
          ? `Answer Key & Solutions: ${quiz.title}`
          : quiz.title);
      resolvedSubject =
        opts.subjectName?.trim() ||
        quiz.subjectName ||
        quiz.subject?.name ||
        resolvedSubject;
      resolvedChapter = resolvedChapter || quiz.chapterTitle || quiz.title;
      subtitle = `Time Limit: ${quiz.timeLimitMinutes} mins • Marking: +${Number(quiz.positiveMarks)} / -${Number(quiz.negativeMarks)} • AI-Generated Practice`;

      if (opts.exportType !== 'ANSWER_KEY_SOLUTIONS') {
        sections.push({
          heading: 'Question Paper Instructions & Questions',
          paragraphs: [
            `Total Questions: ${qs.length} | Time Allowed: ${quiz.timeLimitMinutes} minutes | Marks: +${Number(quiz.positiveMarks)} correct, -${Number(quiz.negativeMarks)} incorrect.`,
            ...qs.map((q, idx) => {
              const optsArr = Array.isArray(q.optionsJson)
                ? (q.optionsJson as Array<{ key: string; text: string }>)
                : [];
              const optLines = optsArr
                .map((o) => `   (${o.key}) ${formatStudentPlainText(o.text)}`)
                .join('\n');
              return `Q${idx + 1}. ${formatStudentPlainText(q.stem)}${optLines ? `\n${optLines}` : ''}`;
            }),
          ],
        });
      }

      if (opts.exportType === 'ANSWER_KEY_SOLUTIONS' || opts.includeAnswerKey) {
        if (includeTables) {
          sections.push({
            heading: 'Answer Key Summary',
            paragraphs: ['Verify answers after attempting all questions independently.'],
            tableHeaders: ['Q#', 'Type', 'Correct Answer', 'Difficulty'],
            tableRows: qs.map((q, idx) => [
              `Q${idx + 1}`,
              q.questionType,
              q.correctAnswer,
              q.difficulty,
            ]),
          });
        }
        sections.push({
          heading: 'Detailed Step-by-Step Solutions',
          paragraphs: qs.map(
            (q, idx) =>
              `Q${idx + 1}. Correct Answer: ${formatStudentPlainText(q.correctAnswer)}\nExplanation: ${formatStudentPlainText(q.explanation)}`,
          ),
        });
      }
    } else if (opts.exportType === 'MOCK_EXAM_PAPER') {
      const mockTest = opts.sourceId
        ? await prisma.mockTest.findFirst({
            where: { id: opts.sourceId },
            include: { exam: true },
          })
        : await prisma.mockTest.findFirst({
            orderBy: { createdAt: 'desc' },
            include: { exam: true },
          });

      if (!mockTest) {
        throw new AppError(
          404,
          'NOT_FOUND',
          'No mock examination paper found to export. Create a mock test first.',
        );
      }

      const rawIds = Array.isArray(mockTest.questionIdsJson)
        ? (mockTest.questionIdsJson as unknown[]).map((x) => String(x)).slice(0, 150)
        : [];
      const fetchedQuestions =
        rawIds.length > 0
          ? await prisma.question.findMany({
              where: { id: { in: rawIds } },
              include: { options: { orderBy: { sortOrder: 'asc' } }, source: true },
            })
          : await prisma.question.findMany({
              where: { examId: mockTest.examId },
              include: { options: { orderBy: { sortOrder: 'asc' } }, source: true },
              take: Math.min(50, Math.max(10, mockTest.questionCount || 20)),
            });
      const qById = new Map(fetchedQuestions.map((q) => [q.id, q]));
      const items =
        rawIds.length > 0
          ? rawIds
              .map((id) => qById.get(id))
              .filter((q): q is (typeof fetchedQuestions)[number] => Boolean(q))
          : fetchedQuestions;

      resolvedTitle = resolvedTitle || mockTest.title;
      resolvedSubject = opts.subjectName?.trim() || mockTest.exam.name;
      resolvedChapter = resolvedChapter || mockTest.testKind;
      subtitle = `${mockTest.exam.name} • Duration: ${mockTest.durationMinutes} mins • Total Marks: ${Number(mockTest.totalMarks)}`;

      sections.push({
        heading: 'Examination Paper',
        paragraphs: [
          mockTest.instructions ||
            'Attempt all questions carefully under timed conditions.',
          ...items.map((q, idx) => {
            const optsText = q.options
              .map((o) => `   (${o.optionKey}) ${formatStudentPlainText(o.optionText)}`)
              .join('\n');
            const badge = q.isPyq
              ? `PYQ ${q.pyqYear ?? ''} (${q.source?.sourceName ?? 'Verified Source'})`
              : q.isAiGenerated
                ? 'AI-Generated Practice'
                : 'Question Bank';
            return `Q${idx + 1}. [${badge}] ${formatStudentPlainText(q.stemMarkdown)}${optsText ? `\n${optsText}` : ''}`;
          }),
        ],
      });

      if (opts.includeAnswerKey) {
        sections.push({
          heading: 'Answer Key & Solutions',
          paragraphs: items.map(
            (q, idx) =>
              `Q${idx + 1}. Answer: ${formatStudentPlainText(q.correctAnswerKey)}\nSolution: ${formatStudentPlainText(q.explanationMarkdown ?? 'Refer to standard concept notes.')}`,
          ),
          ...(includeTables
            ? {
                tableHeaders: ['Q#', 'Key', 'Source Type', 'Marks'],
                tableRows: items.map((q, idx) => [
                  `Q${idx + 1}`,
                  q.correctAnswerKey,
                  q.isPyq ? 'Verified PYQ' : 'Practice',
                  `+${Number(q.marks)}/-${Number(q.negativeMarks)}`,
                ]),
              }
            : {}),
        });
      }
    }

    const toc = includeToc ? sections.map((s, idx) => `${idx + 1}. ${s.heading}`) : [];
    const estimatedPagesOrSlides = Math.max(1, sections.length + (includeToc ? 1 : 0));

    return {
      preview: {
        title: formatStudentPlainText(resolvedTitle || 'Study Document'),
        subtitle: formatStudentPlainText(subtitle),
        exportType: opts.exportType,
        format: opts.format,
        chapterTitle: formatStudentPlainText(resolvedChapter || resolvedTitle || 'General Chapter'),
        subjectName: formatStudentPlainText(resolvedSubject),
        exportDate,
        layoutMode,
        pageOrientation,
        estimatedPagesOrSlides,
        toc,
        sections,
      },
      mindMapRoot,
    };
  }
}

export const documentBuilderService = new DocumentBuilderService();
