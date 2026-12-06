export type DocumentExportFormat = 'PDF' | 'PPTX' | 'DOCX';

export type DocumentExportType =
  | 'FULL_CHAPTER_NOTES'
  | 'SHORT_NOTES'
  | 'REVISION_NOTES'
  | 'FORMULA_SHEET'
  | 'MIND_MAP'
  | 'FLASHCARDS'
  | 'PRACTICE_QUESTIONS'
  | 'MCQ_QUESTION_PAPER'
  | 'MOCK_EXAM_PAPER'
  | 'ANSWER_KEY_SOLUTIONS';

export type DocumentLayoutMode = 'COMPACT' | 'DETAILED';
export type DocumentPageOrientation = 'PORTRAIT' | 'LANDSCAPE';

export interface DocumentExportOptions {
  exportType: DocumentExportType;
  format: DocumentExportFormat;
  sourceId?: string | null;
  title?: string;
  chapterTitle?: string;
  subjectName?: string;
  exportDate?: string;
  pageSize?: 'A4';
  pageOrientation?: DocumentPageOrientation;
  layoutMode?: DocumentLayoutMode;
  includeDiagrams?: boolean;
  includeTables?: boolean;
  includeFormulas?: boolean;
  includePageNumbers?: boolean;
  includeToc?: boolean;
  includeAnswerKey?: boolean;
}

export interface DocumentPreviewSection {
  heading: string;
  paragraphs: string[];
  formulas?: string[];
  tableHeaders?: string[];
  tableRows?: string[][];
}

export interface DocumentPreviewDTO {
  title: string;
  subtitle: string;
  exportType: DocumentExportType;
  format: DocumentExportFormat;
  chapterTitle: string;
  subjectName: string;
  exportDate: string;
  layoutMode: DocumentLayoutMode;
  pageOrientation: DocumentPageOrientation;
  estimatedPagesOrSlides: number;
  toc: string[];
  sections: DocumentPreviewSection[];
}

export interface DocumentExportHistoryDTO {
  id: string;
  sourceId: string | null;
  exportType: DocumentExportType;
  format: DocumentExportFormat;
  title: string;
  chapterTitle: string | null;
  subjectName: string | null;
  layoutMode: DocumentLayoutMode;
  pageOrientation: DocumentPageOrientation;
  fileSizeBytes: number;
  createdAt: string;
}
