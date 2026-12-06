import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import type {
  AIConversationDTO,
  DocumentExportType,
  GeneratedNoteDTO,
  GeneratedQuizDTO,
  LearningResourceDTO,
  MindMapDTO,
  MindMapNode,
  NoteOutputFormat,
  SpeechLanguageHint,
  SttProviderAvailabilityDTO,
  SttProviderId,
  TranscriptSegmentDTO,
} from '@universal-ai-learning/shared';
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Download,
  FileAudio,
  FileText,
  FileVideo,
  HelpCircle,
  ImagePlus,
  Loader2,
  MessageSquare,
  Mic,
  Network,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Square,
  Upload,
  X,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { DocumentExportModal } from '../DocumentExportModal';
import { MathText } from '../MathText';
import {
  VisualMindMapCanvas,
  exportSvgElementToPng,
  exportSvgElementToSvg,
} from '../VisualMindMapCanvas';
import { aiApi } from '../../lib/aiApi';
import { ApiClientError, apiRequest, uploadWithProgress } from '../../lib/apiClient';
import { exportApi } from '../../lib/exportApi';
import { studyTrackerApi } from '../../lib/studyTrackerApi';

export type ClassroomWorkspaceTab =
  | 'NOTES'
  | 'DOUBTS'
  | 'MINDMAP'
  | 'QUIZ'
  | 'TRANSCRIPT';

interface LectureClassroomTabsProps {
  activeLecture: LearningResourceDTO;
  activeLectureText: string;
  transcriptSegments: TranscriptSegmentDTO[];
  hasTranscript: boolean;
  onLectureUpdated: (updated: LearningResourceDTO) => Promise<void> | void;
  activeTab: ClassroomWorkspaceTab;
  onTabChange: (tab: ClassroomWorkspaceTab) => void;
}

const NOTE_FORMAT_OPTIONS: Array<{ value: NoteOutputFormat; label: string }> = [
  { value: 'DETAILED', label: 'Detailed Notes' },
  { value: 'VERY_SHORT', label: 'Short Notes' },
  { value: 'LAST_MINUTE_REVISION', label: 'Revision / Last-Minute' },
  { value: 'FORMULA_SHEET', label: 'Extract Formulas' },
  { value: 'IMPORTANT_DEFINITIONS', label: 'Definitions & Terms' },
];

function resolveNoteExportType(fmt: NoteOutputFormat): DocumentExportType {
  if (fmt === 'VERY_SHORT') return 'SHORT_NOTES';
  if (fmt === 'LAST_MINUTE_REVISION') return 'REVISION_NOTES';
  if (fmt === 'FORMULA_SHEET') return 'FORMULA_SHEET';
  return 'FULL_CHAPTER_NOTES';
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function HighlightedMatchText({
  text,
  query,
}: {
  text: string;
  query: string;
}) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const regex = new RegExp(`(${escapeRegExp(q)})`, 'gi');
  const parts = text.split(regex);
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <mark
            key={i}
            className="rounded bg-cyan-400/35 px-0.5 text-white font-semibold"
          >
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

export function LectureClassroomTabs({
  activeLecture,
  activeLectureText,
  transcriptSegments,
  hasTranscript,
  onLectureUpdated,
  activeTab,
  onTabChange,
}: LectureClassroomTabsProps) {
  // ---------- A. Lecture Notes State ----------
  const [notes, setNotes] = useState<GeneratedNoteDTO[]>([]);
  const [selectedNote, setSelectedNote] = useState<GeneratedNoteDTO | null>(null);
  const [noteFormat, setNoteFormat] = useState<NoteOutputFormat>('DETAILED');
  const [noteLanguage, setNoteLanguage] = useState('English');
  const [forceRegenNote, setForceRegenNote] = useState(false);
  const [generatingNote, setGeneratingNote] = useState(false);
  const [generatingPack, setGeneratingPack] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportModalType, setExportModalType] =
    useState<DocumentExportType>('FULL_CHAPTER_NOTES');
  const [exportModalSourceId, setExportModalSourceId] = useState<string | null>(null);
  const [exportModalTitle, setExportModalTitle] = useState('');
  const [noteStatus, setNoteStatus] = useState<string | null>(null);
  const [noteError, setNoteError] = useState<string | null>(null);

  // ---------- B. AI Doubt Solver State ----------
  const [doubtText, setDoubtText] = useState('');
  const [doubtLanguage, setDoubtLanguage] = useState<'English' | 'Hindi'>('English');
  const [doubtQuestionType, setDoubtQuestionType] =
    useState<'GENERAL' | 'PHYSICS_NUMERICAL' | 'CHEMISTRY_REACTION' | 'ORGANIC_MECHANISM' | 'BIOLOGY_NCERT' | 'ASSERTION_REASON' | 'MCQ' | 'IMAGE_OCR'>('GENERAL');
  const [activeConversation, setActiveConversation] =
    useState<AIConversationDTO | null>(null);
  const [askingDoubt, setAskingDoubt] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [doubtImage, setDoubtImage] = useState<{
    name: string;
    previewUrl: string;
    resourceId: string;
  } | null>(null);
  const [doubtError, setDoubtError] = useState<string | null>(null);

  // ---------- C. Mind Map State ----------
  const [mindMaps, setMindMaps] = useState<MindMapDTO[]>([]);
  const [selectedMap, setSelectedMap] = useState<MindMapDTO | null>(null);
  const [collapsedNodes, setCollapsedNodes] = useState<Record<string, boolean>>({});
  const [selectedMindNode, setSelectedMindNode] = useState<MindMapNode | null>(null);
  const [mmZoom, setMmZoom] = useState(1);
  const [mmPanX, setMmPanX] = useState(0);
  const [mmPanY, setMmPanY] = useState(0);
  const [generatingMap, setGeneratingMap] = useState(false);
  const [regeneratingBranchId, setRegeneratingBranchId] = useState<string | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const mindMapSvgRef = useRef<SVGSVGElement | null>(null);

  // ---------- D. Quiz State ----------
  const [quizzes, setQuizzes] = useState<GeneratedQuizDTO[]>([]);
  const [activeQuiz, setActiveQuiz] = useState<GeneratedQuizDTO | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const [quizDifficulty, setQuizDifficulty] = useState<'EASY' | 'MEDIUM' | 'HARD'>('MEDIUM');
  const [quizQuestionType, setQuizQuestionType] =
    useState<'MCQ_SINGLE' | 'ASSERTION_REASON' | 'MIXED'>('MCQ_SINGLE');
  const [quizCount, setQuizCount] = useState(5);
  const [generatingQuiz, setGeneratingQuiz] = useState(false);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [quizError, setQuizError] = useState<string | null>(null);
  const [quizStatus, setQuizStatus] = useState<string | null>(null);

  // ---------- E. Transcript & Fallback State ----------
  const [transcriptSearch, setTranscriptSearch] = useState('');
  const [copiedTranscript, setCopiedTranscript] = useState(false);
  const [fallbackMode, setFallbackMode] = useState<
    'UPLOAD_AUDIO' | 'UPLOAD_VIDEO' | 'RECORD_AUDIO' | 'PASTE_TEXT'
  >('PASTE_TEXT');
  const [showFallbackControls, setShowFallbackControls] = useState(!hasTranscript);
  const [speechLang, setSpeechLang] = useState<SpeechLanguageHint>('hinglish');
  const [sttProvider, setSttProvider] = useState<SttProviderId>('auto');
  const [sttConfig, setSttConfig] = useState<SttProviderAvailabilityDTO | null>(null);
  const [manualTranscriptInput, setManualTranscriptInput] = useState('');
  const [submittingFallback, setSubmittingFallback] = useState(false);
  const [fallbackProgress, setFallbackProgress] = useState<number | null>(null);
  const [fallbackStatus, setFallbackStatus] = useState<string | null>(null);
  const [fallbackError, setFallbackError] = useState<string | null>(null);

  // Mic Recording state
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);

  useEffect(() => {
    setShowFallbackControls(!hasTranscript);
  }, [activeLecture.id, hasTranscript]);

  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      setRecordingSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  useEffect(() => {
    apiRequest<SttProviderAvailabilityDTO>('/resources/stt-config')
      .then(setSttConfig)
      .catch(() => setSttConfig(null));
  }, []);

  const loadLectureWorkspaceArtifacts = useCallback(async () => {
    const rid = activeLecture.id;
    try {
      const [allNotes, allMaps, allQuizzes] = await Promise.all([
        aiApi.listNotes().catch(() => [] as GeneratedNoteDTO[]),
        aiApi.listMindMaps().catch(() => [] as MindMapDTO[]),
        aiApi.listQuizzes().catch(() => [] as GeneratedQuizDTO[]),
      ]);

      const lecNotes = allNotes.filter((n) => n.resourceId === rid);
      setNotes(lecNotes);
      setSelectedNote((prev) =>
        prev && lecNotes.some((n) => n.id === prev.id) ? prev : lecNotes[0] ?? null,
      );

      const lecMaps = allMaps.filter((m) => m.resourceId === rid);
      setMindMaps(lecMaps);
      setSelectedMap((prev) =>
        prev && lecMaps.some((m) => m.id === prev.id) ? prev : lecMaps[0] ?? null,
      );

      const lecQuizzes = allQuizzes.filter((q) => q.resourceId === rid);
      setQuizzes(lecQuizzes);
      if (lecQuizzes.length > 0) {
        const chosen = lecQuizzes[0];
        setActiveQuiz(chosen);
        const initial: Record<string, string> = {};
        for (const q of chosen.questions ?? []) {
          initial[q.id] = q.userAnswer ?? '';
        }
        setQuizAnswers(initial);
      } else {
        setActiveQuiz(null);
        setQuizAnswers({});
      }
    } catch {
      // Keep UI interactive even if background fetch misses
    }
  }, [activeLecture.id]);

  useEffect(() => {
    setNoteStatus(null);
    setNoteError(null);
    setMapError(null);
    setQuizError(null);
    setQuizStatus(null);
    setDoubtError(null);
    setFallbackError(null);
    setFallbackStatus(null);
    setManualTranscriptInput('');
    setRecordedBlob(null);
    void loadLectureWorkspaceArtifacts();
  }, [activeLecture.id, loadLectureWorkspaceArtifacts]);

  // ---------- Handlers: A. Lecture Notes ----------
  async function handleGenerateNote(fmt: NoteOutputFormat = noteFormat) {
    setNoteFormat(fmt);
    setGeneratingNote(true);
    setNoteError(null);
    setNoteStatus(null);
    try {
      const res = await aiApi.generateNote({
        resourceId: activeLecture.id,
        topicPrompt: `${activeLecture.title} (${fmt.replace(/_/g, ' ')})`,
        noteFormat: fmt,
        preferredLanguage: noteLanguage,
        forceRegenerate: forceRegenNote,
      });
      setSelectedNote(res.note);
      setNotes((prev) => [res.note, ...prev.filter((n) => n.id !== res.note.id)]);
      setNoteStatus(
        `${NOTE_FORMAT_OPTIONS.find((o) => o.value === fmt)?.label ?? 'Notes'} ready.`,
      );
      await studyTrackerApi
        .recordActivity({ minutes: 5, topic: res.note.title })
        .catch(() => {});
    } catch (err) {
      setNoteError(
        err instanceof ApiClientError || err instanceof Error
          ? err.message
          : 'Unable to generate notes right now.',
      );
    } finally {
      setGeneratingNote(false);
    }
  }

  async function handleGenerateFullStudyPack() {
    setGeneratingPack(true);
    setNoteError(null);
    setNoteStatus(null);
    try {
      const pack = await aiApi.generateLectureStudyPack({
        resourceId: activeLecture.id,
        preferredLanguage: noteLanguage,
        forceRegenerate: forceRegenNote,
      });
      const okItems = pack.items.filter((i) => i.status === 'SUCCESS');
      await loadLectureWorkspaceArtifacts();
      setNoteStatus(
        `Study pack completed: ${okItems.length}/${pack.items.length} outputs generated (${pack.chunkCountProcessed} transcript chunks).`,
      );
    } catch (err) {
      setNoteError(
        err instanceof ApiClientError || err instanceof Error
          ? err.message
          : 'Unable to generate lecture study pack.',
      );
    } finally {
      setGeneratingPack(false);
    }
  }

  async function handleDownloadActiveNotePdf() {
    if (!selectedNote) {
      setNoteError('Generate or select a note first to download it as PDF.');
      return;
    }
    setDownloadingPdf(true);
    setNoteError(null);
    try {
      const filename = await exportApi.generateAndDownload({
        exportType: resolveNoteExportType(selectedNote.noteFormat),
        format: 'PDF',
        sourceId: selectedNote.id,
        title: selectedNote.title,
        chapterTitle: activeLecture.chapterTitle ?? activeLecture.title,
        subjectName: activeLecture.subjectName ?? undefined,
        pageSize: 'A4',
        pageOrientation: 'PORTRAIT',
        layoutMode: 'DETAILED',
        includeDiagrams: true,
        includeTables: true,
        includeFormulas: true,
        includePageNumbers: true,
        includeToc: true,
        includeAnswerKey: false,
      });
      setNoteStatus(`Downloaded ${filename}`);
    } catch (err) {
      setNoteError(
        err instanceof ApiClientError || err instanceof Error
          ? err.message
          : 'PDF export failed.',
      );
    } finally {
      setDownloadingPdf(false);
    }
  }

  // ---------- Handlers: B. AI Doubt Solver ----------
  async function handleDoubtImageSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    setDoubtError(null);
    const localPreviewUrl = URL.createObjectURL(file);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('title', `Lecture Doubt Image: ${file.name}`);
      formData.append('resourceType', 'IMAGE');
      const created = await uploadWithProgress<LearningResourceDTO>(
        '/resources/upload',
        formData,
        () => {},
      );
      setDoubtImage({
        name: file.name,
        previewUrl: localPreviewUrl,
        resourceId: created.id,
      });
      setDoubtQuestionType('IMAGE_OCR');
      if (!doubtText.trim()) {
        setDoubtText(
          doubtLanguage === 'Hindi'
            ? 'इस अपलोड किए गए प्रश्न चित्र को चरण-दर-चरण हल करें।'
            : 'Please read this uploaded question image and explain the step-by-step solution.',
        );
      }
    } catch (err) {
      URL.revokeObjectURL(localPreviewUrl);
      setDoubtError(
        err instanceof ApiClientError || err instanceof Error
          ? err.message
          : 'Failed to upload question image.',
      );
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  }

  async function handleAskDoubt(e?: FormEvent) {
    e?.preventDefault();
    const trimmed = doubtText.trim();
    if (!trimmed) return;
    setAskingDoubt(true);
    setDoubtError(null);
    try {
      const res = await aiApi.askTutor({
        conversationId: activeConversation?.id ?? null,
        question: trimmed,
        resourceId: doubtImage?.resourceId || activeLecture.id,
        questionTypeTag: doubtQuestionType,
        explanationLevel: 'EXAM_FOCUSED',
        explanationStyle: 'STEP_BY_STEP',
        preferredLanguage: doubtLanguage,
        saveConversation: true,
      });
      setActiveConversation(res.conversation);
      setDoubtText('');
    } catch (err) {
      setDoubtError(
        err instanceof ApiClientError || err instanceof Error
          ? err.message
          : 'AI Doubt Tutor could not reach an active AI provider right now. Check Settings or Retry.',
      );
    } finally {
      setAskingDoubt(false);
    }
  }

  async function handleBookmarkDoubtMessage(messageId: string, current: boolean) {
    try {
      await aiApi.bookmarkMessage(messageId, !current);
      setActiveConversation((prev) =>
        prev
          ? {
              ...prev,
              messages: prev.messages?.map((m) =>
                m.id === messageId ? { ...m, isBookmarked: !current } : m,
              ),
            }
          : null,
      );
    } catch (err) {
      setDoubtError(err instanceof Error ? err.message : 'Unable to bookmark doubt.');
    }
  }

  async function handleToggleSaveConversation() {
    if (!activeConversation) return;
    try {
      const res = await aiApi.toggleSaveConversation(
        activeConversation.id,
        !activeConversation.isSaved,
      );
      setActiveConversation(res.conversation);
    } catch (err) {
      setDoubtError(err instanceof Error ? err.message : 'Unable to save doubt thread.');
    }
  }

  // ---------- Handlers: C. Mind Map ----------
  async function handleGenerateMindMap() {
    setGeneratingMap(true);
    setMapError(null);
    try {
      const res = await aiApi.generateMindMap({
        resourceId: activeLecture.id,
        title: `${activeLecture.title} — Mind Map`,
        topicPrompt: activeLecture.title,
        maxDepth: 3,
        preferredLanguage: noteLanguage,
      });
      setSelectedMap(res.mindMap);
      setMindMaps((prev) => [
        res.mindMap,
        ...prev.filter((m) => m.id !== res.mindMap.id),
      ]);
      setMmZoom(1);
      setMmPanX(0);
      setMmPanY(0);
      setCollapsedNodes({});
    } catch (err) {
      setMapError(
        err instanceof ApiClientError || err instanceof Error
          ? err.message
          : 'Unable to generate mind map right now.',
      );
    } finally {
      setGeneratingMap(false);
    }
  }

  async function handleRegenerateMindMapBranch(nodeId: string) {
    if (!selectedMap) return;
    setRegeneratingBranchId(nodeId);
    setMapError(null);
    try {
      const res = await aiApi.regenerateMindMapBranch(selectedMap.id, nodeId);
      setSelectedMap(res.mindMap);
    } catch (err) {
      setMapError(err instanceof Error ? err.message : 'Unable to expand branch.');
    } finally {
      setRegeneratingBranchId(null);
    }
  }

  // ---------- Handlers: D. Quiz ----------
  async function handleGenerateQuiz() {
    setGeneratingQuiz(true);
    setQuizError(null);
    setQuizStatus(null);
    try {
      const res = await aiApi.generateQuiz({
        resourceId: activeLecture.id,
        topicPrompt: activeLecture.title,
        subjectName: activeLecture.subjectName ?? undefined,
        chapterTitle: activeLecture.chapterTitle ?? activeLecture.title,
        questionType: quizQuestionType,
        difficulty: quizDifficulty,
        questionCount: quizCount,
        timeLimitMinutes: Math.max(5, quizCount * 2),
        positiveMarks: 4,
        negativeMarks: 1,
      });
      setActiveQuiz(res.quiz);
      setQuizzes((prev) => [res.quiz, ...prev.filter((q) => q.id !== res.quiz.id)]);
      const initAnswers: Record<string, string> = {};
      for (const q of res.quiz.questions ?? []) {
        initAnswers[q.id] = '';
      }
      setQuizAnswers(initAnswers);
      setQuizStatus(`Generated ${res.quiz.questions?.length ?? quizCount} NEET practice MCQs.`);
    } catch (err) {
      setQuizError(
        err instanceof ApiClientError || err instanceof Error
          ? err.message
          : 'Unable to generate NEET quiz right now.',
      );
    } finally {
      setGeneratingQuiz(false);
    }
  }

  async function handleSubmitQuiz(e: FormEvent) {
    e.preventDefault();
    if (!activeQuiz || submittingQuiz) return;
    setSubmittingQuiz(true);
    setQuizError(null);
    try {
      const payload = (activeQuiz.questions ?? []).map((q) => ({
        questionId: q.id,
        answer: quizAnswers[q.id] ?? '',
      }));
      const res = await aiApi.submitQuiz(activeQuiz.id, payload);
      setActiveQuiz(res.quiz);
      setQuizzes((prev) => prev.map((q) => (q.id === res.quiz.id ? res.quiz : q)));
      const qs = res.quiz.questions ?? [];
      const correctCount = qs.filter((q) => q.isCorrect === true).length;
      const wrong = qs.filter((q) => q.isCorrect === false);
      setQuizStatus(
        `Saved quiz result: ${correctCount}/${qs.length} correct${
          res.quiz.lastScore !== null ? ` (${res.quiz.lastScore} marks)` : ''
        }.`,
      );
      await studyTrackerApi
        .recordActivity({
          minutes: Math.max(5, qs.length * 2),
          topic: res.quiz.chapterTitle || activeLecture.title,
        })
        .catch(() => {});
      if (wrong.length > 0) {
        await studyTrackerApi
          .addMistakes(
            wrong.map((q) => ({
              prompt: q.stem,
              topic: res.quiz.chapterTitle || activeLecture.title,
              subject: activeLecture.subjectName ?? 'NEET Practice',
              yourAnswer: quizAnswers[q.id] || 'Skipped',
              correctAnswer: q.correctAnswer,
              explanation: q.explanation,
            })),
          )
          .catch(() => {});
      }
    } catch (err) {
      setQuizError(
        err instanceof ApiClientError || err instanceof Error
          ? err.message
          : 'Failed to submit and save quiz result.',
      );
    } finally {
      setSubmittingQuiz(false);
    }
  }

  // ---------- Handlers: E. Transcript & Fallback ----------
  const resolvedTranscriptDisplay = useMemo((): TranscriptSegmentDTO[] => {
    if (transcriptSegments.length > 0) {
      return transcriptSegments;
    }
    const raw = (activeLecture.transcript?.transcriptText || activeLectureText || '').trim();
    if (!raw) return [];
    return raw
      .split(/\n{2,}/)
      .map((block, idx) => ({
        startSeconds: idx * 60,
        label: `#${idx + 1}`,
        text: block.trim(),
      }))
      .filter((b) => b.text.length > 0);
  }, [transcriptSegments, activeLecture.transcript?.transcriptText, activeLectureText]);

  const filteredTranscriptSegments = useMemo(() => {
    const q = transcriptSearch.trim().toLowerCase();
    if (!q) return resolvedTranscriptDisplay;
    return resolvedTranscriptDisplay.filter((seg) =>
      seg.text.toLowerCase().includes(q),
    );
  }, [resolvedTranscriptDisplay, transcriptSearch]);

  async function handleCopyTranscript() {
    const fullText = (
      activeLecture.transcript?.transcriptText ||
      activeLectureText ||
      resolvedTranscriptDisplay.map((s) => `${s.label} ${s.text}`).join('\n\n')
    ).trim();
    if (!fullText) return;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopiedTranscript(true);
      window.setTimeout(() => setCopiedTranscript(false), 2000);
    } catch {
      setFallbackError('Clipboard permission unavailable in browser.');
    }
  }

  async function handleMediaUploadAndTranscribe(file: File, mediaKind: 'AUDIO' | 'VIDEO') {
    setSubmittingFallback(true);
    setFallbackError(null);
    setFallbackStatus(
      `Uploading ${mediaKind.toLowerCase()} and running Speech-to-Text (${sttProvider}, ${speechLang})...`,
    );
    setFallbackProgress(0);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('language', speechLang);
      formData.append('provider', sttProvider);
      formData.append('mediaKind', mediaKind);

      const updated = await uploadWithProgress<LearningResourceDTO>(
        `/resources/${activeLecture.id}/media-transcribe`,
        formData,
        (pct) => setFallbackProgress(pct),
      );
      await onLectureUpdated(updated);
      setShowFallbackControls(false);
      setFallbackStatus(
        `Transcription saved (${updated.transcript?.wordCount ?? 0} words via ${
          updated.transcript?.sttProvider ?? sttProvider
        }).`,
      );
    } catch (err) {
      setFallbackError(
        err instanceof ApiClientError || err instanceof Error
          ? err.message
          : 'Media transcription failed. Try another STT provider or paste transcript manually.',
      );
    } finally {
      setSubmittingFallback(false);
      setFallbackProgress(null);
    }
  }

  async function handleSaveManualTranscript(e: FormEvent) {
    e.preventDefault();
    if (manualTranscriptInput.trim().length < 20) {
      setFallbackError('Please enter at least 20 characters of lecture transcript.');
      return;
    }
    setSubmittingFallback(true);
    setFallbackError(null);
    try {
      const updated = await apiRequest<LearningResourceDTO>(
        `/resources/${activeLecture.id}/transcript`,
        {
          method: 'POST',
          body: JSON.stringify({
            transcriptText: manualTranscriptInput.trim(),
            language: speechLang,
          }),
        },
      );
      await onLectureUpdated(updated);
      setManualTranscriptInput('');
      setShowFallbackControls(false);
      setFallbackStatus('Transcript saved to lecture workspace.');
    } catch (err) {
      setFallbackError(
        err instanceof ApiClientError || err instanceof Error
          ? err.message
          : 'Failed to save transcript.',
      );
    } finally {
      setSubmittingFallback(false);
    }
  }

  async function handleStartMicRecording() {
    setFallbackError(null);
    setRecordedBlob(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setFallbackError('Audio recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      recordedChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(recordedChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        setRecordedBlob(blob);
      };
      mediaRecorderRef.current = recorder;
      setRecordingSeconds(0);
      setIsRecording(true);
      recorder.start();
    } catch (err) {
      setFallbackError(
        err instanceof Error
          ? `Microphone permission denied or unavailable: ${err.message}`
          : 'Microphone access denied.',
      );
    }
  }

  function handleStopMicRecording() {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
  }

  const tabsMeta: Array<{
    id: ClassroomWorkspaceTab;
    label: string;
    icon: typeof FileText;
    badge?: string;
  }> = [
    {
      id: 'NOTES',
      label: 'Notes',
      icon: FileText,
      badge: notes.length > 0 ? String(notes.length) : undefined,
    },
    { id: 'DOUBTS', label: 'AI Doubt Solver', icon: HelpCircle },
    {
      id: 'MINDMAP',
      label: 'Mind Map',
      icon: Network,
      badge: mindMaps.length > 0 ? String(mindMaps.length) : undefined,
    },
    {
      id: 'QUIZ',
      label: 'Quiz',
      icon: Sparkles,
      badge: quizzes.length > 0 ? String(quizzes.length) : undefined,
    },
    {
      id: 'TRANSCRIPT',
      label: 'Transcript',
      icon: BookOpen,
    },
  ];

  return (
    <section
      aria-label="Lecture Classroom Interactive Workspace"
      className="rounded-2xl bg-[#071B45] border border-[#06B6D4]/35 shadow-[0_0_24px_rgba(6,182,212,0.12)] overflow-hidden"
    >
      {/* Horizontally Scrollable Interactive Tab Bar (Android & Desktop friendly) */}
      <div
        role="tablist"
        aria-label="Lecture study tools"
        className="flex items-center gap-1.5 overflow-x-auto border-b border-[#C5D7FF]/15 bg-[#102C5C] px-3 py-2.5 sm:px-5"
      >
        {tabsMeta.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              role="tab"
              aria-selected={isActive}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] text-white shadow-[0_0_16px_rgba(6,182,212,0.3)]'
                  : 'bg-[#071B45] border border-[#C5D7FF]/20 text-[#C5D7FF] hover:border-[#06B6D4]/60 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
              {item.badge && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                    isActive
                      ? 'bg-[#071B45]/40 text-white'
                      : item.badge === 'Fallback'
                        ? 'bg-amber-500/20 text-amber-200'
                        : 'bg-[#3B82F6]/25 text-cyan-200'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="p-4 sm:p-6">
        {/* ================= A. LECTURE NOTES TAB ================= */}
        {activeTab === 'NOTES' && (
          <div className="space-y-4">
            {!hasTranscript && (
              <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-100">
                <span>Add a transcript or audio first to generate notes.</span>
                <button
                  type="button"
                  onClick={() => onTabChange('TRANSCRIPT')}
                  className="rounded-lg bg-[#F98F08] px-3 py-1.5 text-xs font-extrabold text-[#00205C] hover:bg-[#fb9f2b] cursor-pointer"
                >
                  Add Transcript
                </button>
              </div>
            )}

            <div className="rounded-xl border border-[#C5D7FF]/15 bg-[#102C5C]/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {NOTE_FORMAT_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setNoteFormat(opt.value)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        noteFormat === opt.value
                          ? 'bg-[#3B82F6] text-white'
                          : 'border border-[#C5D7FF]/20 bg-[#071B45] text-[#C5D7FF] hover:border-[#06B6D4]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <select
                    aria-label="Lecture notes language"
                    value={noteLanguage}
                    onChange={(e) => setNoteLanguage(e.target.value)}
                    className="rounded-xl border border-[#C5D7FF]/20 bg-[#071B45] px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="English">English</option>
                    <option value="Hindi">Hindi</option>
                    <option value="Hinglish">Hinglish (Bilingual)</option>
                  </select>
                  <label className="inline-flex items-center gap-1.5 text-[#C5D7FF] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={forceRegenNote}
                      onChange={(e) => setForceRegenNote(e.target.checked)}
                      className="rounded border-[#C5D7FF]/30 bg-[#071B45]"
                    />
                    Refresh
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={generatingNote}
                  onClick={() => void handleGenerateNote(noteFormat)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] px-4 py-2 text-xs font-extrabold text-white hover:opacity-95 disabled:opacity-50 cursor-pointer"
                >
                  {generatingNote ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  Generate Notes
                </button>

                <button
                  type="button"
                  disabled={generatingPack}
                  onClick={() => void handleGenerateFullStudyPack()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#8B5CF6]/50 bg-[#8B5CF6]/15 px-3.5 py-2 text-xs font-bold text-purple-200 hover:bg-[#8B5CF6]/25 disabled:opacity-50 cursor-pointer"
                >
                  {generatingPack ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-purple-300" />
                  )}
                  Study Pack
                </button>

                <button
                  type="button"
                  disabled={downloadingPdf || !selectedNote}
                  onClick={() => void handleDownloadActiveNotePdf()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-45 cursor-pointer"
                >
                  {downloadingPdf ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  Download PDF
                </button>

                {selectedNote && (
                  <button
                    type="button"
                    onClick={() => {
                      setExportModalType(resolveNoteExportType(selectedNote.noteFormat));
                      setExportModalSourceId(selectedNote.id);
                      setExportModalTitle(selectedNote.title);
                      setExportModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-2 text-xs font-semibold text-[#C5D7FF] hover:text-white cursor-pointer"
                  >
                    Export Print Preview (PDF/PPTX/DOCX)
                  </button>
                )}
              </div>

              {noteStatus && (
                <div className="rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200">
                  {noteStatus}
                </div>
              )}
              {noteError && (
                <div className="rounded-lg border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                  {noteError}
                </div>
              )}
            </div>

            {notes.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {notes.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setSelectedNote(n)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      selectedNote?.id === n.id
                        ? 'border-[#06B6D4] bg-[#102C5C] text-white'
                        : 'border-[#C5D7FF]/20 bg-[#0A2253] text-[#C5D7FF]'
                    }`}
                  >
                    {n.noteFormat.replace(/_/g, ' ')} • {n.title.slice(0, 32)}
                  </button>
                ))}
              </div>
            )}

            {selectedNote ? (
              <article className="rounded-xl border border-[#C5D7FF]/20 bg-[#0A2253] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#C5D7FF]/15 pb-3">
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-white">
                      {selectedNote.title}
                    </h3>
                    <span className="text-[11px] text-[#C5D7FF]">
                      {selectedNote.noteFormat.replace(/_/g, ' ')}
                    </span>
                  </div>
                </div>
                <div className="text-sm leading-relaxed text-[#E6EEFF]">
                  <MathText text={selectedNote.contentMarkdown} />
                </div>
              </article>
            ) : (
              <div className="rounded-xl border border-dashed border-[#C5D7FF]/20 p-4 text-center text-xs text-[#C5D7FF]">
                Choose a format and click <strong>Generate Notes</strong>.
              </div>
            )}
          </div>
        )}

        {/* ================= B. AI DOUBT SOLVER TAB ================= */}
        {activeTab === 'DOUBTS' && (
          <div className="space-y-4">
            <form
              onSubmit={(e) => void handleAskDoubt(e)}
              className="rounded-xl border border-[#C5D7FF]/15 bg-[#102C5C]/70 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <select
                    aria-label="Doubt solver language"
                    value={doubtLanguage}
                    onChange={(e) =>
                      setDoubtLanguage(e.target.value as 'English' | 'Hindi')
                    }
                    className="rounded-xl border border-[#C5D7FF]/20 bg-[#071B45] px-2.5 py-1.5 text-white"
                  >
                    <option value="English">English</option>
                    <option value="Hindi">Hindi</option>
                  </select>
                  <select
                    aria-label="NEET doubt question type"
                    value={doubtQuestionType}
                    onChange={(e) =>
                      setDoubtQuestionType(
                        e.target.value as typeof doubtQuestionType,
                      )
                    }
                    className="rounded-xl border border-[#C5D7FF]/20 bg-[#071B45] px-2.5 py-1.5 text-white"
                  >
                    <option value="GENERAL">Concept</option>
                    <option value="PHYSICS_NUMERICAL">Physics Numerical</option>
                    <option value="CHEMISTRY_REACTION">Chemistry Reaction</option>
                    <option value="ORGANIC_MECHANISM">Organic Mechanism</option>
                    <option value="BIOLOGY_NCERT">Biology NCERT</option>
                    <option value="ASSERTION_REASON">Assertion &amp; Reason</option>
                    <option value="MCQ">MCQ</option>
                    <option value="IMAGE_OCR">Question Image</option>
                  </select>
                  <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 px-3 py-1.5 text-xs font-bold text-purple-200 hover:bg-[#8B5CF6]/25 cursor-pointer">
                    {uploadingImage ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ImagePlus className="h-3.5 w-3.5" />
                    )}
                    Upload Image
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void handleDoubtImageSelect(e)}
                    />
                  </label>
                </div>
              </div>

              {doubtImage && (
                <div className="flex items-center gap-3 rounded-xl border border-[#06B6D4]/40 bg-[#071B45] p-2.5">
                  <img
                    src={doubtImage.previewUrl}
                    alt={doubtImage.name}
                    className="h-12 w-12 rounded-lg object-cover border border-white/15"
                  />
                  <div className="min-w-0 flex-1 text-xs font-bold text-white truncate">
                    {doubtImage.name}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      URL.revokeObjectURL(doubtImage.previewUrl);
                      setDoubtImage(null);
                    }}
                    className="rounded-lg p-1 text-[#C5D7FF] hover:text-white cursor-pointer"
                    aria-label="Remove attached doubt image"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={doubtText}
                  onChange={(e) => setDoubtText(e.target.value)}
                  placeholder="Ask a conceptual doubt, numerical formula question, or explain the uploaded image..."
                  className="flex-1 rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3.5 py-2.5 text-xs text-white placeholder:text-[#C5D7FF]/55"
                />
                <button
                  type="submit"
                  disabled={askingDoubt || !doubtText.trim()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] px-4 py-2.5 text-xs font-extrabold text-white hover:opacity-95 disabled:opacity-50 cursor-pointer shrink-0"
                >
                  {askingDoubt ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  Solve Doubt
                </button>
              </div>

              {doubtError && (
                <div className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200 flex items-center justify-between gap-2">
                  <span>{doubtError}</span>
                  <button
                    type="button"
                    onClick={() => void handleAskDoubt()}
                    className="rounded-lg bg-rose-500/30 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              )}
            </form>

            {activeConversation ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-white">
                    {activeConversation.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleToggleSaveConversation()}
                    className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1 text-[11px] font-semibold cursor-pointer ${
                      activeConversation.isSaved
                        ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                        : 'border-[#C5D7FF]/25 bg-[#102C5C] text-[#C5D7FF]'
                    }`}
                  >
                    {activeConversation.isSaved ? (
                      <>
                        <BookmarkCheck className="h-3.5 w-3.5" />
                        Saved Doubt Thread
                      </>
                    ) : (
                      <>
                        <Bookmark className="h-3.5 w-3.5" />
                        Save Thread
                      </>
                    )}
                  </button>
                </div>

                <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                  {(activeConversation.messages ?? []).map((msg) => (
                    <div
                      key={msg.id}
                      className={`rounded-xl border p-3.5 text-xs space-y-2 ${
                        msg.role === 'USER'
                          ? 'bg-[#102C5C] border-[#3B82F6]/35 text-white'
                          : 'bg-[#0A2253] border-[#06B6D4]/30 text-[#E6EEFF]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold uppercase text-[10px] tracking-wider text-cyan-300">
                            {msg.role === 'USER' ? 'Your Question' : 'AI Doubt Tutor'}
                          </span>
                          {msg.sourceKind && (
                            <span className="rounded bg-[#071B45] px-1.5 py-0.5 text-[10px] text-[#C5D7FF]">
                              {msg.sourceKind === 'CACHED'
                                ? 'Cached Answer'
                                : msg.sourceKind === 'GROQ'
                                  ? 'Groq API'
                                  : msg.sourceKind === 'OPENROUTER'
                                    ? 'OpenRouter API'
                                    : 'Gemini API'}
                            </span>
                          )}
                        </div>

                        {msg.role === 'ASSISTANT' && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleBookmarkDoubtMessage(msg.id, msg.isBookmarked)
                            }
                            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                              msg.isBookmarked
                                ? 'bg-amber-500/20 text-amber-200'
                                : 'bg-[#071B45] text-[#C5D7FF] hover:text-white'
                            }`}
                          >
                            {msg.isBookmarked ? (
                              <>
                                <BookmarkCheck className="h-3.5 w-3.5 text-amber-300" />
                                Bookmarked
                              </>
                            ) : (
                              <>
                                <Bookmark className="h-3.5 w-3.5" />
                                Bookmark Doubt
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      <div className="leading-relaxed">
                        <MathText text={msg.content} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#C5D7FF]/20 p-4 text-center text-xs text-[#C5D7FF]">
                Ask a doubt or upload a question image.
              </div>
            )}
          </div>
        )}

        {/* ================= C. MIND MAP TAB ================= */}
        {activeTab === 'MINDMAP' && (
          <div className="space-y-4">
            {!hasTranscript && (
              <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-100">
                <span>Add a transcript first for topic mind maps.</span>
                <button
                  type="button"
                  onClick={() => onTabChange('TRANSCRIPT')}
                  className="rounded-lg bg-[#F98F08] px-3 py-1 text-xs font-bold text-[#00205C] cursor-pointer"
                >
                  Add Transcript
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C5D7FF]/15 bg-[#102C5C]/70 p-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={generatingMap}
                  onClick={() => void handleGenerateMindMap()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] px-4 py-2 text-xs font-extrabold text-white hover:opacity-95 disabled:opacity-50 cursor-pointer"
                >
                  {generatingMap ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Network className="h-3.5 w-3.5" />
                  )}
                  Generate Mind Map
                </button>
                {mindMaps.length > 0 && (
                  <select
                    aria-label="Select lecture mind map"
                    value={selectedMap?.id ?? ''}
                    onChange={(e) => {
                      const found = mindMaps.find((m) => m.id === e.target.value) ?? null;
                      setSelectedMap(found);
                    }}
                    className="rounded-xl border border-[#C5D7FF]/20 bg-[#071B45] px-3 py-2 text-xs text-white"
                  >
                    {mindMaps.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.title}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {selectedMap && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <button
                    type="button"
                    aria-label="Zoom out mind map"
                    onClick={() =>
                      setMmZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(1))))
                    }
                    className="rounded-lg border border-[#C5D7FF]/25 bg-[#071B45] p-1.5 text-white cursor-pointer"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMmZoom(1);
                      setMmPanX(0);
                      setMmPanY(0);
                    }}
                    className="rounded-lg border border-[#C5D7FF]/25 bg-[#071B45] px-2.5 py-1.5 text-[#C5D7FF] cursor-pointer"
                  >
                    {Math.round(mmZoom * 100)}%
                  </button>
                  <button
                    type="button"
                    aria-label="Zoom in mind map"
                    onClick={() =>
                      setMmZoom((z) => Math.min(1.8, Number((z + 0.1).toFixed(1))))
                    }
                    className="rounded-lg border border-[#C5D7FF]/25 bg-[#071B45] p-1.5 text-white cursor-pointer"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!mindMapSvgRef.current) return;
                      void exportSvgElementToPng(
                        mindMapSvgRef.current,
                        `${selectedMap.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`,
                      );
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-[#071B45] px-2.5 py-1.5 font-semibold text-emerald-200 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    PNG
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!mindMapSvgRef.current) return;
                      exportSvgElementToSvg(
                        mindMapSvgRef.current,
                        `${selectedMap.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.svg`,
                      );
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/40 bg-[#071B45] px-2.5 py-1.5 font-semibold text-cyan-200 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    SVG
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportModalType('MIND_MAP');
                      setExportModalSourceId(selectedMap.id);
                      setExportModalTitle(selectedMap.title);
                      setExportModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#3B82F6]/45 bg-[#071B45] px-2.5 py-1.5 font-semibold text-white cursor-pointer"
                  >
                    PDF
                  </button>
                </div>
              )}
            </div>

            {mapError && (
              <div className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                {mapError}
              </div>
            )}

            {selectedMap ? (
              <div className="space-y-3">
                <VisualMindMapCanvas
                  ref={mindMapSvgRef}
                  rootNode={selectedMap.rootNode}
                  collapsed={collapsedNodes}
                  onToggleCollapse={(id) =>
                    setCollapsedNodes((prev) => ({ ...prev, [id]: !prev[id] }))
                  }
                  onSelectNode={setSelectedMindNode}
                  selectedNodeId={selectedMindNode?.id ?? null}
                  zoom={mmZoom}
                  panX={mmPanX}
                  panY={mmPanY}
                  onPanChange={(x, y) => {
                    setMmPanX(x);
                    setMmPanY(y);
                  }}
                  onZoomChange={setMmZoom}
                />

                {selectedMindNode && (
                  <div className="rounded-xl border border-[#06B6D4]/30 bg-[#0A2253] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="space-y-1 flex-1">
                      <div className="font-bold text-white">
                        <MathText text={selectedMindNode.label} inline />{' '}
                        <span className="text-[10px] text-cyan-300">
                          ({selectedMindNode.nodeType})
                        </span>
                      </div>
                      {selectedMindNode.summary && (
                        <div className="text-[#C5D7FF]">
                          <MathText text={selectedMindNode.summary} />
                        </div>
                      )}
                      {selectedMindNode.formula && (
                        <div className="text-purple-200">
                          Formula: <MathText text={selectedMindNode.formula} inline />
                        </div>
                      )}
                    </div>
                    {selectedMindNode.id !== selectedMap.rootNode.id && (
                      <button
                        type="button"
                        disabled={regeneratingBranchId === selectedMindNode.id}
                        onClick={() =>
                          void handleRegenerateMindMapBranch(selectedMindNode.id)
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-[#3B82F6]/45 bg-[#071B45] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        {regeneratingBranchId === selectedMindNode.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="h-3.5 w-3.5" />
                        )}
                        Expand Branch
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#C5D7FF]/20 p-4 text-center text-xs text-[#C5D7FF]">
                Click <strong>Generate Mind Map</strong>.
              </div>
            )}
          </div>
        )}

        {/* ================= D. QUIZ TAB ================= */}
        {activeTab === 'QUIZ' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#C5D7FF]/15 bg-[#102C5C]/70 p-4 flex flex-wrap items-end justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-end gap-3">
                <label className="space-y-1">
                  <span className="text-[#C5D7FF] block">Difficulty</span>
                  <select
                    value={quizDifficulty}
                    onChange={(e) =>
                      setQuizDifficulty(e.target.value as 'EASY' | 'MEDIUM' | 'HARD')
                    }
                    className="rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-1.5 text-white"
                  >
                    <option value="EASY">Easy</option>
                    <option value="MEDIUM">Medium (NEET Standard)</option>
                    <option value="HARD">Hard (Rank Booster)</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[#C5D7FF] block">Format</span>
                  <select
                    value={quizQuestionType}
                    onChange={(e) =>
                      setQuizQuestionType(e.target.value as typeof quizQuestionType)
                    }
                    className="rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-1.5 text-white"
                  >
                    <option value="MCQ_SINGLE">MCQ (Single Correct)</option>
                    <option value="ASSERTION_REASON">Assertion &amp; Reason</option>
                    <option value="MIXED">Mixed Questions</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[#C5D7FF] block">Questions</span>
                  <select
                    value={quizCount}
                    onChange={(e) => setQuizCount(Number(e.target.value))}
                    className="rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-1.5 text-white"
                  >
                    <option value={5}>5 MCQs</option>
                    <option value={10}>10 MCQs</option>
                    <option value={15}>15 MCQs</option>
                  </select>
                </label>
              </div>

              <button
                type="button"
                disabled={generatingQuiz}
                onClick={() => void handleGenerateQuiz()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] px-4 py-2 font-extrabold text-white hover:opacity-95 disabled:opacity-50 cursor-pointer"
              >
                {generatingQuiz ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                Generate Quiz
              </button>
            </div>

            {quizStatus && (
              <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200">
                {quizStatus}
              </div>
            )}
            {quizError && (
              <div className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                {quizError}
              </div>
            )}

            {quizzes.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {quizzes.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      setActiveQuiz(q);
                      const map: Record<string, string> = {};
                      for (const item of q.questions ?? []) {
                        map[item.id] = item.userAnswer ?? '';
                      }
                      setQuizAnswers(map);
                    }}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      activeQuiz?.id === q.id
                        ? 'border-[#06B6D4] bg-[#102C5C] text-white'
                        : 'border-[#C5D7FF]/20 bg-[#0A2253] text-[#C5D7FF]'
                    }`}
                  >
                    {q.title.slice(0, 32)} {q.completedAt ? '✓' : ''}
                  </button>
                ))}
              </div>
            )}

            {activeQuiz ? (
              <form onSubmit={(e) => void handleSubmitQuiz(e)} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#C5D7FF]">
                  <span>
                    <strong className="text-white">{activeQuiz.title}</strong> • +4 / -1 Marking
                  </span>
                  {activeQuiz.completedAt && activeQuiz.lastScore !== null && (
                    <span className="rounded-full bg-emerald-500/20 border border-emerald-400/40 px-3 py-1 font-bold text-emerald-200">
                      Saved Score: {activeQuiz.lastScore}
                    </span>
                  )}
                </div>

                {(activeQuiz.questions ?? []).map((q, idx) => (
                  <div
                    key={q.id}
                    className="rounded-xl border border-[#C5D7FF]/20 bg-[#0A2253] p-4 space-y-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-cyan-300">
                        Q{idx + 1} • {q.difficulty}
                      </span>
                      {activeQuiz.completedAt && q.isCorrect !== null && (
                        <span
                          className={`inline-flex items-center gap-1 font-bold ${
                            q.isCorrect ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {q.isCorrect ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" /> Correct
                            </>
                          ) : (
                            <>
                              <XCircle className="h-3.5 w-3.5" /> Incorrect (Ans: {q.correctAnswer})
                            </>
                          )}
                        </span>
                      )}
                    </div>

                    <div className="text-sm text-white">
                      <MathText text={q.stem} />
                    </div>

                    {q.options && q.options.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.options.map((opt) => {
                          const selected = quizAnswers[q.id] === opt.key;
                          return (
                            <label
                              key={opt.key}
                              className={`flex items-start gap-2 rounded-xl border px-3 py-2 cursor-pointer select-none transition ${
                                selected
                                  ? 'border-[#06B6D4] bg-[#102C5C] text-white'
                                  : 'border-[#C5D7FF]/20 bg-[#071B45] text-[#C5D7FF]'
                              }`}
                            >
                              <input
                                type="radio"
                                name={`classroom-q-${q.id}`}
                                checked={selected}
                                disabled={Boolean(activeQuiz.completedAt)}
                                onChange={() =>
                                  setQuizAnswers((prev) => ({
                                    ...prev,
                                    [q.id]: opt.key,
                                  }))
                                }
                                className="mt-0.5 accent-[#06B6D4]"
                              />
                              <span>
                                <strong>{opt.key}.</strong> <MathText text={opt.text} inline />
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    ) : (
                      <input
                        type="text"
                        value={quizAnswers[q.id] ?? ''}
                        disabled={Boolean(activeQuiz.completedAt)}
                        onChange={(e) =>
                          setQuizAnswers((prev) => ({
                            ...prev,
                            [q.id]: e.target.value,
                          }))
                        }
                        placeholder="Type your answer..."
                        className="w-full rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-2 text-white"
                      />
                    )}

                    {activeQuiz.completedAt && q.explanation && (
                      <div className="rounded-lg border border-emerald-400/25 bg-emerald-500/10 p-2.5 text-[#E6EEFF]">
                        <strong className="text-emerald-300">Explanation: </strong>
                        <MathText text={q.explanation} />
                      </div>
                    )}
                  </div>
                ))}

                {!activeQuiz.completedAt && (
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={submittingQuiz}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-extrabold text-[#00205C] hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
                    >
                      {submittingQuiz ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      Submit &amp; Save Quiz Results
                    </button>
                  </div>
                )}
              </form>
            ) : (
              <div className="rounded-xl border border-dashed border-[#C5D7FF]/20 p-4 text-center text-xs text-[#C5D7FF]">
                Select difficulty and click <strong>Generate Quiz</strong>.
              </div>
            )}
          </div>
        )}

        {/* ================= E. TRANSCRIPT TAB ================= */}
        {activeTab === 'TRANSCRIPT' && (
          <div className="space-y-4">
            {/* Search, Copy & Fallback Toggle Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#C5D7FF]/15 bg-[#102C5C]/70 p-3.5">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="h-3.5 w-3.5 text-[#C5D7FF] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={transcriptSearch}
                  onChange={(e) => setTranscriptSearch(e.target.value)}
                  placeholder="Search transcript keywords, formulas, or concepts..."
                  className="w-full rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] pl-8 pr-3 py-2 text-xs text-white placeholder:text-[#C5D7FF]/55"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {transcriptSearch.trim() && (
                  <span className="text-[11px] font-semibold text-cyan-300">
                    {filteredTranscriptSegments.length} matches
                  </span>
                )}
                <button
                  type="button"
                  disabled={resolvedTranscriptDisplay.length === 0}
                  onClick={() => void handleCopyTranscript()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-2 text-xs font-semibold text-white hover:border-[#06B6D4] disabled:opacity-45 cursor-pointer"
                >
                  {copiedTranscript ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-300" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <ClipboardCopy className="h-3.5 w-3.5 text-cyan-300" />
                      Copy Text
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowFallbackControls((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#8B5CF6]/45 bg-[#8B5CF6]/15 px-3 py-2 text-xs font-bold text-purple-200 hover:bg-[#8B5CF6]/25 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {showFallbackControls ? 'Hide Upload / Record' : 'Upload Media / Record / Paste'}
                </button>
              </div>
            </div>

            {fallbackStatus && (
              <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-2.5 text-xs text-emerald-200">
                {fallbackStatus}
              </div>
            )}
            {fallbackError && (
              <div className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200 flex items-center justify-between gap-2">
                <span>{fallbackError}</span>
                <button
                  type="button"
                  onClick={() => setFallbackError(null)}
                  className="rounded-lg bg-rose-500/25 px-2 py-1 text-[11px] font-bold text-white cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Subtitle-Unavailable Fallback Panel (Audio / Video / Record / Paste) */}
                {showFallbackControls && (
              <div className="rounded-xl border border-[#06B6D4]/35 bg-[#102C5C] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-white">
                    Upload Audio/Video, Record, or Paste Transcript
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs">
                    <select
                      aria-label="Fallback spoken language"
                      value={speechLang}
                      onChange={(e) =>
                        setSpeechLang(e.target.value as SpeechLanguageHint)
                      }
                      className="rounded-lg border border-[#C5D7FF]/25 bg-[#071B45] px-2.5 py-1 text-white"
                    >
                      <option value="hinglish">Hindi + English (Hinglish)</option>
                      <option value="en">English</option>
                      <option value="hi">Hindi</option>
                      <option value="auto">Auto Detect</option>
                    </select>

                    <select
                      aria-label="Fallback transcription provider"
                      value={sttProvider}
                      onChange={(e) => setSttProvider(e.target.value as SttProviderId)}
                      className="rounded-lg border border-[#C5D7FF]/25 bg-[#071B45] px-2.5 py-1 text-white"
                    >
                      <option value="auto">
                        Auto ({sttConfig?.configuredProvider ?? 'Groq Whisper / Gemini'})
                      </option>
                      <option value="groq_whisper">Groq Whisper</option>
                      <option value="gemini">Gemini Audio</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'UPLOAD_AUDIO', label: 'Audio (MP3/WAV/M4A)', icon: FileAudio },
                      { id: 'UPLOAD_VIDEO', label: 'Video (MP4/WebM)', icon: FileVideo },
                      { id: 'RECORD_AUDIO', label: 'Record Audio', icon: Mic },
                      { id: 'PASTE_TEXT', label: 'Paste Transcript', icon: ClipboardCopy },
                    ] as const
                  ).map((mode) => {
                    const Icon = mode.icon;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setFallbackMode(mode.id)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                          fallbackMode === mode.id
                            ? 'bg-[#3B82F6] text-white'
                            : 'border border-[#C5D7FF]/20 bg-[#071B45] text-[#C5D7FF]'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {mode.label}
                      </button>
                    );
                  })}
                </div>

                {fallbackMode === 'UPLOAD_AUDIO' && (
                  <label className="block rounded-xl border border-dashed border-[#06B6D4]/50 bg-[#071B45] p-4 text-center text-xs text-[#C5D7FF] cursor-pointer hover:border-[#06B6D4]">
                    <span className="font-bold text-white block mb-1">
                      Select Audio File (MP3, WAV, M4A)
                    </span>
                    {fallbackProgress !== null
                      ? `Transcribing (${fallbackProgress}%)...`
                      : 'Choose an audio file to transcribe'}
                    <input
                      type="file"
                      accept=".mp3,.wav,.m4a,audio/*"
                      disabled={submittingFallback}
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleMediaUploadAndTranscribe(f, 'AUDIO');
                        e.target.value = '';
                      }}
                    />
                  </label>
                )}

                {fallbackMode === 'UPLOAD_VIDEO' && (
                  <label className="block rounded-xl border border-dashed border-[#06B6D4]/50 bg-[#071B45] p-4 text-center text-xs text-[#C5D7FF] cursor-pointer hover:border-[#06B6D4]">
                    <span className="font-bold text-white block mb-1">
                      Select Video (MP4, WebM)
                    </span>
                    {fallbackProgress !== null
                      ? `Transcribing (${fallbackProgress}%)...`
                      : 'Choose a video file to transcribe'}
                    <input
                      type="file"
                      accept=".mp4,.webm,video/mp4,video/webm"
                      disabled={submittingFallback}
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleMediaUploadAndTranscribe(f, 'VIDEO');
                        e.target.value = '';
                      }}
                    />
                  </label>
                )}

                {fallbackMode === 'RECORD_AUDIO' && (
                  <div className="rounded-xl border border-[#C5D7FF]/20 bg-[#071B45] p-4 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      {!isRecording ? (
                        <button
                          type="button"
                          onClick={() => void handleStartMicRecording()}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-3.5 py-2 font-bold text-white hover:bg-rose-400 cursor-pointer"
                        >
                          <Mic className="h-3.5 w-3.5" />
                          Start Mic Recording
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleStopMicRecording}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 font-extrabold text-[#00205C] cursor-pointer"
                        >
                          <Square className="h-3.5 w-3.5 fill-current" />
                          Stop ({Math.floor(recordingSeconds / 60)}:
                          {String(recordingSeconds % 60).padStart(2, '0')})
                        </button>
                      )}

                      {recordedBlob && !isRecording && (
                        <button
                          type="button"
                          disabled={submittingFallback}
                          onClick={() => {
                            const file = new File(
                              [recordedBlob],
                              `classroom-recording-${Date.now()}.webm`,
                              { type: recordedBlob.type || 'audio/webm' },
                            );
                            void handleMediaUploadAndTranscribe(file, 'AUDIO');
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#06B6D4] px-3.5 py-2 font-extrabold text-[#00205C] cursor-pointer"
                        >
                          {submittingFallback ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5" />
                          )}
                          Transcribe Recording
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {fallbackMode === 'PASTE_TEXT' && (
                  <form
                    onSubmit={(e) => void handleSaveManualTranscript(e)}
                    className="space-y-2 text-xs"
                  >
                    <textarea
                      rows={4}
                      value={manualTranscriptInput}
                      onChange={(e) => setManualTranscriptInput(e.target.value)}
                      placeholder="Paste existing lecture transcript, timestamped subtitles, or permitted class notes..."
                      className="w-full rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-2 text-white placeholder:text-[#C5D7FF]/55"
                    />
                    <button
                      type="submit"
                      disabled={submittingFallback}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#F98F08] px-4 py-2 font-extrabold text-[#00205C] hover:bg-[#fb9f2b] disabled:opacity-50 cursor-pointer"
                    >
                      {submittingFallback ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="h-3.5 w-3.5" />
                      )}
                      Save Pasted Transcript
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* Uncertain Terms & Warnings Transparency Banner */}
            {((activeLecture.transcript?.uncertainTerms?.length ?? 0) > 0 ||
              (activeLecture.transcript?.transcriptionWarnings?.length ?? 0) > 0) && (
              <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3.5 space-y-1.5 text-xs text-amber-100">
                <div className="font-bold flex items-center gap-1.5 text-amber-200">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Uncertain Scientific Terms &amp; Transcription Warnings Flagged
                </div>
                <ul className="list-disc pl-5 space-y-1">
                  {activeLecture.transcript?.uncertainTerms?.map((term, i) => (
                    <li key={`u-${i}`}>
                      <strong>{term.term}</strong>
                      {term.timestampLabel ? ` (${term.timestampLabel})` : ''}:{' '}
                      {term.reason} — <em>{term.suggestedCheck}</em>
                    </li>
                  ))}
                  {activeLecture.transcript?.transcriptionWarnings?.map((w, i) => (
                    <li key={`w-${i}`}>
                      {w.timestampLabel ? `[${w.timestampLabel}] ` : ''}
                      {w.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Timestamped / Searchable Transcript Feed */}
            {filteredTranscriptSegments.length > 0 ? (
              <div className="max-h-96 overflow-y-auto space-y-2 pr-1">
                {filteredTranscriptSegments.map((seg, idx) => (
                  <div
                    key={`${seg.startSeconds}-${idx}`}
                    className={`rounded-xl border p-3 text-xs space-y-1 ${
                      seg.uncertain
                        ? 'border-amber-400/40 bg-amber-500/10'
                        : 'border-[#C5D7FF]/15 bg-[#0A2253]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-cyan-300">
                        [{seg.label}]
                      </span>
                      {seg.uncertain && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                          Uncertain Speech / Term
                        </span>
                      )}
                    </div>
                    <p className="text-[#E6EEFF] leading-relaxed">
                      <HighlightedMatchText text={seg.text} query={transcriptSearch} />
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#C5D7FF]/20 p-4 text-center text-xs text-[#C5D7FF]">
                {transcriptSearch.trim()
                  ? 'No matching transcript text found.'
                  : 'No transcript yet. Upload audio/video, record, or paste text above.'}
              </div>
            )}
          </div>
        )}
      </div>

      <DocumentExportModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        defaultExportType={exportModalType}
        sourceId={exportModalSourceId}
        defaultTitle={exportModalTitle || activeLecture.title}
        defaultChapterTitle={activeLecture.chapterTitle ?? activeLecture.title}
        defaultSubjectName={activeLecture.subjectName ?? ''}
      />
    </section>
  );
}
