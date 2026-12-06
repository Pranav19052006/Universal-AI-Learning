import { useEffect, useState } from 'react';
import type {
  DocumentExportFormat,
  DocumentExportOptions,
  DocumentExportType,
  DocumentLayoutMode,
  DocumentPageOrientation,
  DocumentPreviewDTO,
} from '@universal-ai-learning/shared';
import {
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Loader2,
  Presentation,
  X,
} from 'lucide-react';
import { exportApi } from '../lib/exportApi';

export const EXPORT_TYPE_LABELS: Array<{ value: DocumentExportType; label: string }> = [
  { value: 'FULL_CHAPTER_NOTES', label: 'Full Chapter Notes' },
  { value: 'SHORT_NOTES', label: 'Short Notes' },
  { value: 'REVISION_NOTES', label: 'Revision Notes' },
  { value: 'FORMULA_SHEET', label: 'Formula Sheet' },
  { value: 'MIND_MAP', label: 'Mind Map' },
  { value: 'FLASHCARDS', label: 'Flashcards' },
  { value: 'PRACTICE_QUESTIONS', label: 'Practice Questions' },
  { value: 'MCQ_QUESTION_PAPER', label: 'MCQ Question Paper' },
  { value: 'MOCK_EXAM_PAPER', label: 'Mock Exam Paper' },
  { value: 'ANSWER_KEY_SOLUTIONS', label: 'Answer Key & Detailed Solutions' },
];

interface DocumentExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultExportType: DocumentExportType;
  sourceId?: string | null;
  defaultTitle?: string;
  defaultChapterTitle?: string;
  defaultSubjectName?: string;
  allowTypeSelection?: boolean;
}

export function DocumentExportModal({
  isOpen,
  onClose,
  defaultExportType,
  sourceId = null,
  defaultTitle = '',
  defaultChapterTitle = '',
  defaultSubjectName = '',
  allowTypeSelection = true,
}: DocumentExportModalProps) {
  const [exportType, setExportType] = useState<DocumentExportType>(defaultExportType);
  const [format, setFormat] = useState<DocumentExportFormat>('PDF');
  const [title, setTitle] = useState(defaultTitle);
  const [chapterTitle, setChapterTitle] = useState(defaultChapterTitle);
  const [subjectName, setSubjectName] = useState(defaultSubjectName);
  const [exportDate, setExportDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [pageOrientation, setPageOrientation] =
    useState<DocumentPageOrientation>('PORTRAIT');
  const [layoutMode, setLayoutMode] = useState<DocumentLayoutMode>('DETAILED');
  const [includeDiagrams, setIncludeDiagrams] = useState(true);
  const [includeTables, setIncludeTables] = useState(true);
  const [includeFormulas, setIncludeFormulas] = useState(true);
  const [includePageNumbers, setIncludePageNumbers] = useState(true);
  const [includeToc, setIncludeToc] = useState(true);
  const [includeAnswerKey, setIncludeAnswerKey] = useState(
    defaultExportType === 'ANSWER_KEY_SOLUTIONS',
  );

  const [preview, setPreview] = useState<DocumentPreviewDTO | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setExportType(defaultExportType);
    setTitle(defaultTitle);
    setChapterTitle(defaultChapterTitle);
    setSubjectName(defaultSubjectName);
    setIncludeAnswerKey(defaultExportType === 'ANSWER_KEY_SOLUTIONS');
    setError(null);
    setStatusMessage(null);
  }, [isOpen, defaultExportType, defaultTitle, defaultChapterTitle, defaultSubjectName]);

  const buildOptions = (): DocumentExportOptions => ({
    exportType,
    format,
    sourceId: sourceId ?? null,
    title: title.trim() || undefined,
    chapterTitle: chapterTitle.trim() || undefined,
    subjectName: subjectName.trim() || undefined,
    exportDate: exportDate.trim() || undefined,
    pageSize: 'A4',
    pageOrientation,
    layoutMode,
    includeDiagrams,
    includeTables,
    includeFormulas,
    includePageNumbers,
    includeToc,
    includeAnswerKey,
  });

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      setPreviewing(true);
      setError(null);
      try {
        const res = await exportApi.preview(buildOptions());
        if (active) setPreview(res.preview);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to build document preview.');
        }
      } finally {
        if (active) setPreviewing(false);
      }
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    isOpen,
    exportType,
    format,
    sourceId,
    title,
    chapterTitle,
    subjectName,
    exportDate,
    pageOrientation,
    layoutMode,
    includeDiagrams,
    includeTables,
    includeFormulas,
    includePageNumbers,
    includeToc,
    includeAnswerKey,
  ]);

  if (!isOpen) return null;

  async function handleDownload() {
    setDownloading(true);
    setError(null);
    setStatusMessage(null);
    try {
      const filename = await exportApi.generateAndDownload(buildOptions());
      setStatusMessage(`Downloaded ${filename} and saved to Download History.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate document.');
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Document Export Generator"
    >
      <div className="w-full max-w-5xl max-h-[92vh] overflow-hidden rounded-2xl border border-[#C5D7FF]/25 bg-[#071B45] shadow-2xl flex flex-col">
        <div className="flex items-center justify-between border-b border-[#C5D7FF]/20 bg-[#102C5C] px-5 py-3.5">
          <div>
            <h2 className="text-base font-bold text-white">
              Document Generator &amp; Print Preview
            </h2>
            <p className="text-[11px] text-[#C5D7FF]">
              UNIVERSAL AI LEARNING • Powered by VIDYA × VIGYAN • Selectable PDF, PPTX &amp; DOCX
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="rounded-lg border border-[#C5D7FF]/25 p-1.5 text-[#C5D7FF] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-5 p-5">
          {/* Options Column */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-[#C5D7FF]/20 bg-[#102C5C] p-4 space-y-3">
              {allowTypeSelection && (
                <label className="block space-y-1 text-xs">
                  <span className="text-[#C5D7FF]">Document Type</span>
                  <select
                    value={exportType}
                    onChange={(e) => setExportType(e.target.value as DocumentExportType)}
                    className="w-full rounded-lg border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-2 text-white"
                  >
                    {EXPORT_TYPE_LABELS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <div className="space-y-1 text-xs">
                <span className="text-[#C5D7FF]">Export Format</span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { value: 'PDF', label: 'PDF (A4)', Icon: FileText },
                      { value: 'PPTX', label: 'PPTX Slides', Icon: Presentation },
                      { value: 'DOCX', label: 'DOCX Word', Icon: FileSpreadsheet },
                    ] as const
                  ).map(({ value, label, Icon }) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setFormat(value)}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold cursor-pointer ${
                        format === value
                          ? 'border-[#3B82F6] bg-[#3B82F6] text-white'
                          : 'border-[#C5D7FF]/25 bg-[#071B45] text-[#C5D7FF] hover:text-white'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="text-[#C5D7FF]">Document Title</span>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Auto-filled from selected content"
                  className="w-full rounded-lg border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-1.5 text-white placeholder:text-[#C5D7FF]/45"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1 text-xs">
                  <span className="text-[#C5D7FF]">Chapter Title</span>
                  <input
                    type="text"
                    value={chapterTitle}
                    onChange={(e) => setChapterTitle(e.target.value)}
                    placeholder="e.g., Thermodynamics"
                    className="w-full rounded-lg border border-[#C5D7FF]/25 bg-[#071B45] px-2.5 py-1.5 text-white placeholder:text-[#C5D7FF]/45"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[#C5D7FF]">Subject</span>
                  <input
                    type="text"
                    value={subjectName}
                    onChange={(e) => setSubjectName(e.target.value)}
                    placeholder="e.g., Physics"
                    className="w-full rounded-lg border border-[#C5D7FF]/25 bg-[#071B45] px-2.5 py-1.5 text-white placeholder:text-[#C5D7FF]/45"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <label className="space-y-1 text-xs">
                  <span className="text-[#C5D7FF]">Date</span>
                  <input
                    type="date"
                    value={exportDate}
                    onChange={(e) => setExportDate(e.target.value)}
                    className="w-full rounded-lg border border-[#C5D7FF]/25 bg-[#071B45] px-2 py-1.5 text-white"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[#C5D7FF]">Orientation</span>
                  <select
                    value={pageOrientation}
                    onChange={(e) =>
                      setPageOrientation(e.target.value as DocumentPageOrientation)
                    }
                    className="w-full rounded-lg border border-[#C5D7FF]/25 bg-[#071B45] px-2 py-1.5 text-white"
                  >
                    <option value="PORTRAIT">A4 Portrait</option>
                    <option value="LANDSCAPE">A4 Landscape</option>
                  </select>
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[#C5D7FF]">Layout Density</span>
                  <select
                    value={layoutMode}
                    onChange={(e) => setLayoutMode(e.target.value as DocumentLayoutMode)}
                    className="w-full rounded-lg border border-[#C5D7FF]/25 bg-[#071B45] px-2 py-1.5 text-white"
                  >
                    <option value="DETAILED">Detailed</option>
                    <option value="COMPACT">Compact</option>
                  </select>
                </label>
              </div>

              <div className="pt-1 space-y-1.5 text-xs text-[#C5D7FF]">
                <div className="font-semibold text-white">Document Elements</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeToc}
                      onChange={(e) => setIncludeToc(e.target.checked)}
                    />
                    Table of Contents
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeFormulas}
                      onChange={(e) => setIncludeFormulas(e.target.checked)}
                    />
                    Formulas Box
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeTables}
                      onChange={(e) => setIncludeTables(e.target.checked)}
                    />
                    Structured Tables
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeDiagrams}
                      onChange={(e) => setIncludeDiagrams(e.target.checked)}
                    />
                    Concept Diagrams
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includePageNumbers}
                      onChange={(e) => setIncludePageNumbers(e.target.checked)}
                    />
                    Page Numbers
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeAnswerKey}
                      onChange={(e) => setIncludeAnswerKey(e.target.checked)}
                    />
                    Include Answer Key
                  </label>
                </div>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-red-400/40 bg-red-500/15 px-3 py-2 text-xs text-red-200">
                {error}
              </div>
            )}
            {statusMessage && (
              <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{statusMessage}</span>
              </div>
            )}
          </div>

          {/* Live Preview Column */}
          <div className="lg:col-span-7 flex flex-col rounded-xl border border-[#C5D7FF]/20 bg-[#051434] overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#C5D7FF]/15 bg-[#102C5C] px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2 font-semibold text-white">
                <Eye className="h-3.5 w-3.5 text-[#3B82F6]" />
                <span>Live Document Preview</span>
                {preview && (
                  <span className="rounded-full bg-[#071B45] px-2 py-0.5 text-[10px] text-[#C5D7FF]">
                    ~{preview.estimatedPagesOrSlides}{' '}
                    {format === 'PPTX' ? 'slides' : 'pages'} • A4{' '}
                    {pageOrientation.toLowerCase()}
                  </span>
                )}
              </div>
              {previewing && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#3B82F6]" />}
            </div>

            <div className="flex-1 overflow-y-auto p-4 max-h-[58vh]">
              {!preview ? (
                <div className="py-16 text-center text-xs text-[#C5D7FF]">
                  {previewing ? 'Preparing live preview...' : 'Adjust options to preview.'}
                </div>
              ) : (
                <div className="rounded-lg bg-white text-slate-900 p-6 shadow-md space-y-4">
                  <div className="border-b-2 border-[#071B45] pb-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
                      UNIVERSAL AI LEARNING • VIDYA × VIGYAN
                    </div>
                    <h3 className="mt-1 text-xl font-bold text-[#071B45]">{preview.title}</h3>
                    <div className="mt-1 flex flex-wrap gap-3 text-xs text-slate-600">
                      <span>Subject: {preview.subjectName}</span>
                      <span>Chapter: {preview.chapterTitle}</span>
                      <span>Date: {preview.exportDate}</span>
                      <span>Mode: {preview.layoutMode}</span>
                    </div>
                  </div>

                  {includeToc && preview.toc.length > 0 && (
                    <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                      <div className="text-xs font-bold text-[#071B45] mb-1">
                        Table of Contents
                      </div>
                      <ol className="list-decimal list-inside text-xs text-slate-700 space-y-0.5">
                        {preview.toc.map((entry, idx) => (
                          <li key={idx}>{entry}</li>
                        ))}
                      </ol>
                    </div>
                  )}

                  {preview.sections.map((section, idx) => (
                    <div key={idx} className="space-y-2 border-b border-slate-100 pb-3 last:border-0">
                      <h4 className="text-sm font-bold text-[#102C5C]">{section.heading}</h4>
                      {section.paragraphs.map((p, pIdx) => (
                        <p key={pIdx} className="text-xs leading-relaxed text-slate-800 whitespace-pre-wrap">
                          {p}
                        </p>
                      ))}

                      {includeFormulas && section.formulas && section.formulas.length > 0 && (
                        <div className="rounded border border-blue-200 bg-blue-50/70 p-2.5 space-y-1">
                          <div className="text-[11px] font-semibold text-blue-900">
                            Formulas &amp; Key Relations
                          </div>
                          {section.formulas.map((f, fIdx) => (
                            <div key={fIdx} className="font-mono text-xs text-blue-950">
                              {f}
                            </div>
                          ))}
                        </div>
                      )}

                      {includeTables &&
                        section.tableHeaders &&
                        section.tableRows &&
                        section.tableRows.length > 0 && (
                          <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-[11px]">
                              <thead>
                                <tr className="bg-[#071B45] text-white">
                                  {section.tableHeaders.map((h, hIdx) => (
                                    <th key={hIdx} className="border border-slate-300 px-2 py-1 text-left">
                                      {h}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {section.tableRows.slice(0, 12).map((row, rIdx) => (
                                  <tr key={rIdx} className="even:bg-slate-50">
                                    {row.map((cell, cIdx) => (
                                      <td key={cIdx} className="border border-slate-300 px-2 py-1 text-slate-800">
                                        {cell}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#C5D7FF]/20 bg-[#102C5C] px-5 py-3">
          <span className="text-xs text-[#C5D7FF]">
            {includePageNumbers ? 'Page numbers included' : 'Page numbers hidden'} •{' '}
            {format} selectable text output
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-4 py-2 text-xs font-semibold text-[#C5D7FF] hover:text-white cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={downloading}
              onClick={() => void handleDownload()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-600 disabled:opacity-50 cursor-pointer"
            >
              {downloading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              Download {format}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
