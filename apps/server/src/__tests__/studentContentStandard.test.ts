import {
  containsRawTechnicalSyntax,
  decodeHtmlEntities,
  formatStudentPlainText,
  latexToUnicode,
  sanitizeAiStudentFormatting,
  sanitizeUserFacingMessage,
} from '@universal-ai-learning/shared';
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import {
  buildFlashcardsPrompt,
  buildMindMapPrompt,
  buildNeetTutorSystemInstruction,
  buildNotesGenerationPrompt,
  buildQuizPrompt,
  buildTutorSystemInstruction,
} from '../services/ai/promptTemplates';
import type { BuiltDocumentBundle } from '../services/exports/documentBuilderService';
import { generateDocxBuffer } from '../services/exports/docxExportService';
import { generatePdfBuffer } from '../services/exports/pdfExportService';

describe('Student-Friendly Content Standard utilities', () => {
  it('cleans raw LaTeX delimiters, HTML entities, double-escapes, and leaked reasoning tags while preserving code & [UNCERTAIN]', () => {
    const raw =
      '<think>internal chain of thought</think>\n' +
      '```markdown\n' +
      '### Newton &amp; Motion\n' +
      'Formula: \\( F = m \\\\cdot a \\) and \\[ a = \\\\frac{v - u}{t} \\]\n' +
      '```python\ndef force(m, a):\n    return m * a\n```\n' +
      '[UNCERTAIN]\n' +
      '```';

    const cleaned = sanitizeAiStudentFormatting(raw, {
      preserveLatexDelimiters: true,
      preserveCodeBlocks: true,
    });

    expect(cleaned).not.toContain('<think>');
    expect(cleaned).not.toContain('internal chain of thought');
    expect(cleaned).not.toContain('&amp;');
    expect(cleaned).toContain('Newton & Motion');
    expect(cleaned).toContain('$F = m \\cdot a$');
    expect(cleaned).toContain('$$\na = \\frac{v - u}{t}\n$$');
    expect(cleaned).toContain('```python\ndef force(m, a):\n    return m * a\n```');
    expect(cleaned).toContain('[UNCERTAIN]');
  });

  it('converts physics, mathematics, and chemistry LaTeX cleanly to readable Unicode without raw braces or backslashes', () => {
    expect(latexToUnicode('$$F = G \\frac{m_1 m_2}{r^2}$$')).toBe('F = G (m₁ m₂)/r²');
    expect(latexToUnicode('$\\frac{v - u}{t}$')).toBe('(v - u)/t');
    expect(latexToUnicode('$\\sqrt{x^2 + y^2}$')).toBe('√(x² + y²)');
    expect(latexToUnicode('$\\ce{2H2 + O2 -> 2H2O}$')).toBe('2H₂ + O₂ → 2H₂O');
    expect(latexToUnicode('$\\ce{SO4^2- + NH4^+ <=> (NH4)2SO4}$')).toBe('SO₄²⁻ + NH₄⁺ ⇌ (NH₄)₂SO₄');
    expect(latexToUnicode('$\\Delta G \\leq 0$')).toBe('Δ G ≤ 0');
  });

  it('formats mixed markdown and math cleanly for mobile, mind maps, and document exports without mangling currency', () => {
    const raw =
      '### Conservation of Momentum\n' +
      '**Key Idea:** Total momentum stays constant when external force $F_{ext} = 0$.\n' +
      '- Formula: $\\frac{m_1 v_1 + m_2 v_2}{m_1 + m_2}$\n' +
      '- Reaction: \\ce{C6H12O6 + 6O2 -> 6CO2 + 6H2O}\n' +
      'Book price rose from $100 to $200.';

    const plain = formatStudentPlainText(raw);
    expect(plain).not.toContain('###');
    expect(plain).not.toContain('**');
    expect(plain).not.toContain('\\frac');
    expect(plain).not.toContain('\\ce');
    expect(plain).toContain('Conservation of Momentum');
    expect(plain).toContain('• Formula:');
    expect(plain).toContain('C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O');
    expect(plain).toContain('$100 to $200');
    expect(containsRawTechnicalSyntax(plain)).toBe(false);
  });

  it('decodes common and numeric HTML entities safely', () => {
    expect(decodeHtmlEntities('A &amp; B &lt; C &rarr; D &times; 2 &#39;ok&#39;')).toBe(
      "A & B < C → D × 2 'ok'",
    );
  });

  it('normalizes technical error messages into calm student-friendly guidance', () => {
    expect(
      sanitizeUserFacingMessage(
        'Error: PrismaClientKnownRequestError: SQLSTATE[23000] ER_DUP_ENTRY at line 42',
      ),
    ).toBe('Something went wrong. Please try again in a moment.');
    expect(sanitizeUserFacingMessage('ECONNREFUSED 127.0.0.1:5000')).toMatch(/internet connection/i);
    expect(sanitizeUserFacingMessage('Gemini returned 429 rate limit exceeded')).toMatch(/busy right now/i);
    expect(sanitizeUserFacingMessage('Please enter a valid chapter title.')).toBe(
      'Please enter a valid chapter title.',
    );
  });

  it('injects Student-Friendly Content rules into central prompt templates', () => {
    const beginnerTutor = buildTutorSystemInstruction({
      level: 'BEGINNER',
      category: 'SCHOOL',
      style: 'SIMPLE',
      followUpAction: 'STANDARD',
      preferredLanguage: 'English',
    });
    expect(beginnerTutor).toMatch(/Beginner Approach/i);
    expect(beginnerTutor).toMatch(/Student-Friendly Formatting & Clarity Standard/i);

    const neetTutor = buildNeetTutorSystemInstruction({
      level: 'INTERMEDIATE',
      category: 'MEDICAL_NEET',
      style: 'EXAM_ORIENTED',
      followUpAction: 'STANDARD',
      preferredLanguage: 'English',
    });
    expect(neetTutor).toContain('[UNCERTAIN]');
    expect(neetTutor).toMatch(/symbol/i);

    const notes = buildNotesGenerationPrompt({
      titleHint: 'Electrostatics',
      noteFormat: 'DETAILED',
      preferredLanguage: 'English',
      chunks: [],
    });
    expect(notes.systemInstruction).toMatch(/Student-Friendly Formatting & Clarity Standard/i);

    const mindMap = buildMindMapPrompt({
      titleHint: 'Optics',
      maxDepth: 3,
      preferredLanguage: 'English',
      chunks: [],
    });
    expect(mindMap.systemInstruction).toMatch(/readable symbols like H₂O/i);

    const flashcards = buildFlashcardsPrompt({
      titleHint: 'Chemical Bonding',
      cardCount: 5,
      difficulty: 'MEDIUM',
      preferredLanguage: 'English',
      chunks: [],
    });
    expect(flashcards.systemInstruction).toMatch(/Student-Friendly/i);

    const quiz = buildQuizPrompt({
      titleHint: 'Kinematics',
      questionType: 'MCQ_SINGLE',
      difficulty: 'MEDIUM',
      questionCount: 3,
      preferredLanguage: 'English',
      chunks: [],
    });
    expect(quiz.systemInstruction).toMatch(/step by step/i);
  });

  it('strips raw markdown and LaTeX noise from DOCX and PDF exports', async () => {
    const bundle: BuiltDocumentBundle = {
      preview: {
        title: '**Laws of Motion**',
        subtitle: 'Format: SHORT NOTES',
        exportType: 'SHORT_NOTES',
        format: 'PDF',
        chapterTitle: 'Mechanics',
        subjectName: 'Physics',
        exportDate: '2026-12-06',
        layoutMode: 'DETAILED',
        pageOrientation: 'PORTRAIT',
        estimatedPagesOrSlides: 2,
        toc: ['1. Force & Acceleration'],
        sections: [
          {
            heading: '### Second Law &amp; Impulse',
            paragraphs: [
              '**Net Force:** $F = \\frac{dp}{dt}$ and chemical balance $\\ce{2H2 + O2 -> 2H2O}$.',
            ],
            formulas: ['$$F = m \\cdot a$$'],
          },
        ],
      },
      mindMapRoot: null,
    };

    const opts = {
      exportType: 'SHORT_NOTES' as const,
      format: 'DOCX' as const,
      layoutMode: 'DETAILED' as const,
      pageOrientation: 'PORTRAIT' as const,
    };

    const docxBuf = await generateDocxBuffer(bundle, opts);
    const zip = await JSZip.loadAsync(docxBuf);
    const xml = (await zip.file('word/document.xml')?.async('string')) ?? '';
    expect(xml).toContain('Second Law &amp; Impulse'); // XML-escaped ampersand
    expect(xml).not.toContain('###');
    expect(xml).not.toContain('\\frac');
    expect(xml).not.toContain('\\ce');
    expect(xml).toContain('2H₂ + O₂ → 2H₂O');

    const pdfBuf = await generatePdfBuffer(bundle, { ...opts, format: 'PDF' });
    expect(pdfBuf.subarray(0, 5).toString('utf8')).toBe('%PDF-');
    expect(pdfBuf.length).toBeGreaterThan(1500);
  });
});
