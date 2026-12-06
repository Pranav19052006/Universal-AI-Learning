import type {
  LectureImportMode,
  LectureStudyPackItemResultDTO,
  LectureStudyPackOutputKey,
  LectureStudyPackResponseDTO,
  LearningResourceDTO,
  PlatformDetectionResultDTO,
  ResourceFolderDTO,
  ResourceTaxonomyOptions,
  SpeechLanguageHint,
  SttProviderAvailabilityDTO,
  SttProviderId,
} from '@universal-ai-learning/shared';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardPaste,
  Database,
  ExternalLink,
  FileAudio,
  FileUp,
  FileVideo,
  Globe,
  Loader2,
  MessageSquare,
  Mic,
  RefreshCw,
  Search,
  Sparkles,
  Square,
  Trash2,
  Upload,
  X,
  Youtube,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { aiApi } from '../lib/aiApi';
import { ApiClientError, apiRequest, uploadWithProgress } from '../lib/apiClient';
import { studyTrackerApi } from '../lib/studyTrackerApi';

interface ImportLearningMaterialPanelProps {
  taxonomy?: ResourceTaxonomyOptions;
  folders?: ResourceFolderDTO[];
  onImported?: (resource: LearningResourceDTO) => void | Promise<void>;
  compact?: boolean;
}

type FallbackTab = 'PASTE' | 'AUDIO' | 'VIDEO' | 'RECORD';

const STUDY_PACK_OPTIONS: Array<{
  key: LectureStudyPackOutputKey;
  label: string;
}> = [
  { key: 'DETAILED_NOTES', label: 'Detailed Notes' },
  { key: 'SHORT_NOTES', label: 'Short Notes' },
  { key: 'REVISION_NOTES', label: 'Revision Notes' },
  { key: 'FORMULA_SHEET', label: 'Formulas' },
  { key: 'DEFINITIONS', label: 'Definitions' },
  { key: 'MIND_MAP', label: 'Mind Map' },
  { key: 'FLASHCARDS', label: 'Flashcards' },
  { key: 'NEET_MCQS', label: 'NEET MCQs' },
];

export function hasAccessibleTranscript(item: LearningResourceDTO | null | undefined): boolean {
  if (!item?.transcript) return false;
  const st = item.transcript.availabilityStatus;
  return (
    (st === 'RETRIEVED' || st === 'UPLOADED' || st === 'AVAILABLE') &&
    Boolean(item.transcript.transcriptText && item.transcript.transcriptText.trim())
  );
}

function formatRecClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function ImportLearningMaterialPanel({
  taxonomy: externalTaxonomy,
  folders: externalFolders,
  onImported,
  compact = false,
}: ImportLearningMaterialPanelProps) {
  const [importMode, setImportMode] = useState<LectureImportMode>('YOUTUBE_LECTURE');
  const [url, setUrl] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [examId, setExamId] = useState('');
  const [folderId, setFolderId] = useState('');
  const [tags, setTags] = useState('');

  const [taxonomy, setTaxonomy] = useState<ResourceTaxonomyOptions>(
    externalTaxonomy ?? { exams: [], subjects: [], chapters: [], topics: [] },
  );
  const [folders, setFolders] = useState<ResourceFolderDTO[]>(externalFolders ?? []);

  const [detecting, setDetecting] = useState(false);
  const [detection, setDetection] = useState<PlatformDetectionResultDTO | null>(null);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [processingStage, setProcessingStage] = useState<string | null>(null);
  const [importedResource, setImportedResource] = useState<LearningResourceDTO | null>(null);

  const [history, setHistory] = useState<LearningResourceDTO[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  // Fallback & STT states
  const [fallbackResourceId, setFallbackResourceId] = useState<string | null>(null);
  const [fallbackTab, setFallbackTab] = useState<FallbackTab>('PASTE');
  const [standaloneFallbackOpen, setStandaloneFallbackOpen] = useState(false);
  const [transcriptText, setTranscriptText] = useState('');
  const [uploadingSupplement, setUploadingSupplement] = useState(false);
  const [supplementProgress, setSupplementProgress] = useState<number | null>(null);
  const [languageHint, setLanguageHint] = useState<SpeechLanguageHint>('auto');
  const [sttProvider, setSttProvider] = useState<SttProviderId>('auto');
  const [sttAvailability, setSttAvailability] =
    useState<SttProviderAvailabilityDTO | null>(null);

  // Live microphone audio recorder state
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedPreviewUrl, setRecordedPreviewUrl] = useState<string | null>(null);

  // Lecture Study Pack builder state
  const [selectedPackOutputs, setSelectedPackOutputs] = useState<
    LectureStudyPackOutputKey[]
  >(STUDY_PACK_OPTIONS.map((o) => o.key));
  const [packLanguage, setPackLanguage] = useState<'English' | 'Hindi'>('English');
  const [forceRegeneratePack, setForceRegeneratePack] = useState(false);
  const [generatingPack, setGeneratingPack] = useState(false);
  const [studyPackResult, setStudyPackResult] =
    useState<LectureStudyPackResponseDTO | null>(null);
  const [retryingPackKey, setRetryingPackKey] =
    useState<LectureStudyPackOutputKey | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [completedIds, setCompletedIds] = useState<Record<string, boolean>>({});
  const [directFileUploading, setDirectFileUploading] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const all = await apiRequest<LearningResourceDTO[]>('/resources?limit=30');
      const externalItems = all.filter(
        (r) =>
          r.resourceType === 'YOUTUBE_LINK' ||
          r.resourceType === 'WEBSITE_LINK' ||
          r.resourceType === 'AUDIO' ||
          r.resourceType === 'VIDEO' ||
          r.sourcePlatform !== null,
      );
      setHistory(externalItems);
    } catch {
      setHistory([]);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory();
    apiRequest<SttProviderAvailabilityDTO>('/resources/stt-config')
      .then(setSttAvailability)
      .catch(() => {});
    if (!externalTaxonomy) {
      apiRequest<ResourceTaxonomyOptions>('/resources/taxonomy')
        .then(setTaxonomy)
        .catch(() => {});
    }
    if (!externalFolders) {
      apiRequest<ResourceFolderDTO[]>('/folders')
        .then(setFolders)
        .catch(() => {});
    }
  }, [externalFolders, externalTaxonomy, loadHistory]);

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
      if (recordedPreviewUrl) URL.revokeObjectURL(recordedPreviewUrl);
    };
  }, [recordedPreviewUrl]);

  // Poll recently imported item while queued/processing
  useEffect(() => {
    if (
      !importedResource ||
      (importedResource.processingStatus !== 'QUEUED' &&
        importedResource.processingStatus !== 'PROCESSING')
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      apiRequest<LearningResourceDTO>(`/resources/${importedResource.id}`)
        .then((fresh) => {
          setImportedResource(fresh);
          if (
            fresh.processingStatus === 'INDEXED' ||
            fresh.processingStatus === 'FAILED'
          ) {
            void loadHistory();
          }
        })
        .catch(() => {});
    }, 2000);
    return () => window.clearInterval(timer);
  }, [importedResource, loadHistory]);

  const activeFallbackTarget = useMemo(() => {
    if (fallbackResourceId) {
      return history.find((item) => item.id === fallbackResourceId) ?? importedResource;
    }
    if (
      importedResource &&
      (!hasAccessibleTranscript(importedResource) ||
        importedResource.source?.accessState === 'REQUIRES_AUTH' ||
        importedResource.source?.accessState === 'RESTRICTED')
    ) {
      return importedResource;
    }
    return null;
  }, [fallbackResourceId, history, importedResource]);

  async function handleDirectFileUpload(file: File) {
    setDirectFileUploading(true);
    setError(null);
    setStatusMessage(null);
    setProgress(15);
    setProcessingStage('Uploading study document & extracting readable content...');
    try {
      const formData = new FormData();
      formData.append('file', file);
      if (customTitle.trim()) formData.append('title', customTitle.trim());
      if (description.trim()) formData.append('description', description.trim());
      if (folderId) formData.append('folderId', folderId);
      if (subjectId) formData.append('subjectId', subjectId);
      if (examId) formData.append('examId', examId);
      if (tags.trim()) formData.append('tags', tags.trim());

      const uploaded = await uploadWithProgress<LearningResourceDTO>(
        '/resources/upload',
        formData,
        (pct) => setProgress(pct),
      );
      setProgress(100);
      setProcessingStage('Indexed');
      setImportedResource(uploaded);
      setStatusMessage(
        `Uploaded permitted study file "${uploaded.title}" (${uploaded.processingStatus}). Choose any Lecture Study Pack tool below.`,
      );
      await loadHistory();
      if (onImported) await onImported(uploaded);
    } catch (err) {
      setProgress(null);
      setProcessingStage(null);
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Failed to upload permitted study file.',
      );
    } finally {
      setDirectFileUploading(false);
    }
  }

  async function handleMarkLectureCompleted(item: LearningResourceDTO) {
    setError(null);
    try {
      await studyTrackerApi.recordLectureCompleted({
        resourceId: item.id,
        title: item.title,
        topic: item.title,
        subject: item.subjectName ?? 'General',
        sourceUrl: item.externalUrl ?? null,
        minutes: 45,
      });
      setCompletedIds((prev) => ({ ...prev, [item.id]: true }));
      setStatusMessage(`Marked "${item.title}" completed (+45m logged in Study Tracker).`);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to save lecture completion to Study Tracker.',
      );
    }
  }

  async function handlePasteUrl() {
    setError(null);
    if (!navigator.clipboard?.readText) {
      setError('Clipboard read is unavailable in this browser. Please paste with Ctrl+V.');
      return;
    }
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (!text) {
        setError('Clipboard is empty. Copy a YouTube or coaching lecture URL first.');
        return;
      }
      setUrl(text);
      setStatusMessage('URL pasted from clipboard.');
    } catch {
      setError('Clipboard permission denied. Please paste directly into the URL field.');
    }
  }

  async function handleDetectPlatform() {
    if (!url.trim()) {
      setError('Enter or paste a lecture URL first.');
      return;
    }
    setDetecting(true);
    setError(null);
    setStatusMessage(null);
    try {
      const result = await apiRequest<PlatformDetectionResultDTO>(
        '/resources/detect-platform',
        {
          method: 'POST',
          body: JSON.stringify({ url: url.trim() }),
        },
      );
      setDetection(result);
      if (result.platformCode === 'YOUTUBE' && importMode !== 'YOUTUBE_LECTURE') {
        setImportMode('YOUTUBE_LECTURE');
      } else if (
        result.platformCode === 'COACHING_BATCH' &&
        importMode !== 'COACHING_BATCH'
      ) {
        setImportMode('COACHING_BATCH');
      }
      if (!customTitle && result.suggestedTitle) {
        setCustomTitle(result.suggestedTitle);
      }
    } catch (err) {
      setDetection(null);
      setError(
        err instanceof ApiClientError ? err.message : 'Unable to inspect this URL.',
      );
    } finally {
      setDetecting(false);
    }
  }

  async function handleImport(e: FormEvent) {
    e.preventDefault();
    if (!url.trim()) {
      setError('Please enter a valid lecture or batch resource URL.');
      return;
    }
    setImporting(true);
    setError(null);
    setStatusMessage(null);
    setStudyPackResult(null);
    setProgress(25);
    setProcessingStage('Checking public subtitles/captions & indexing timestamps...');
    try {
      const timer1 = window.setTimeout(() => setProgress(65), 250);
      const created = await apiRequest<LearningResourceDTO>('/resources/import-url', {
        method: 'POST',
        body: JSON.stringify({
          url: url.trim(),
          importMode,
          title: customTitle.trim() || undefined,
          description: description.trim() || undefined,
          folderId: folderId || null,
          subjectId: subjectId || null,
          examId: examId || null,
          tags: tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
        }),
      });
      window.clearTimeout(timer1);
      setProgress(100);
      setImportedResource(created);

      if (hasAccessibleTranscript(created)) {
        setProcessingStage(
          `Transcript ready (${created.transcript?.segments.length ?? 0} segments${
            created.transcript?.fromCache ? ', loaded from cache' : ''
          })`,
        );
        setFallbackResourceId(null);
        setStatusMessage(
          `Imported "${created.title}" with accessible subtitles. Generate your Lecture Study Pack below.`,
        );
      } else {
        setProcessingStage('Subtitles unavailable — automatic fallback options ready');
        setFallbackResourceId(created.id);
        setFallbackTab('AUDIO');
        setStatusMessage(
          `Imported "${created.title}". No public subtitles were accessible — upload lecture audio/video, record audio, or paste an existing transcript below.`,
        );
      }

      await loadHistory();
      if (onImported) await onImported(created);
    } catch (err) {
      setProgress(null);
      setProcessingStage(null);
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to import learning URL.',
      );
    } finally {
      setImporting(false);
    }
  }

  function handleClear() {
    setUrl('');
    setCustomTitle('');
    setDescription('');
    setTags('');
    setDetection(null);
    setImportedResource(null);
    setFallbackResourceId(null);
    setStandaloneFallbackOpen(false);
    setTranscriptText('');
    setStudyPackResult(null);
    setProgress(null);
    setProcessingStage(null);
    setError(null);
    setStatusMessage(null);
  }

  async function handleUploadTranscriptText(targetId?: string | null) {
    if (!transcriptText.trim()) {
      setError('Paste lecture transcript text (timestamps like [01:15] supported).');
      return;
    }
    setUploadingSupplement(true);
    setError(null);
    setProcessingStage('Chunking & indexing pasted transcript...');
    try {
      let updated: LearningResourceDTO;
      if (targetId) {
        updated = await apiRequest<LearningResourceDTO>(
          `/resources/${targetId}/transcript`,
          {
            method: 'POST',
            body: JSON.stringify({
              transcriptText: transcriptText.trim(),
              language: languageHint === 'hi' ? 'hi' : 'en',
            }),
          },
        );
      } else {
        updated = await apiRequest<LearningResourceDTO>('/resources/note', {
          method: 'POST',
          body: JSON.stringify({
            title: customTitle.trim() || 'Pasted Lecture Transcript',
            resourceType: 'PERSONAL_NOTE',
            contentText: transcriptText.trim(),
            subjectId: subjectId || null,
            examId: examId || null,
            folderId: folderId || null,
          }),
        });
      }
      setImportedResource(updated);
      setTranscriptText('');
      setFallbackResourceId(null);
      setStandaloneFallbackOpen(false);
      setProcessingStage('Transcript indexed');
      setStatusMessage(
        `Transcript saved & indexed for "${updated.title}". Ready for Lecture Study Pack generation.`,
      );
      await loadHistory();
      if (onImported) await onImported(updated);
    } catch (err) {
      setProcessingStage(null);
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to save transcript.',
      );
    } finally {
      setUploadingSupplement(false);
    }
  }

  async function handleUploadSupplementFile(targetId: string, file: File) {
    setUploadingSupplement(true);
    setSupplementProgress(10);
    setError(null);
    setProcessingStage(`Uploading ${file.name} and extracting text chunks...`);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const updated = await uploadWithProgress<LearningResourceDTO>(
        `/resources/${targetId}/transcript`,
        fd,
        setSupplementProgress,
      );
      setImportedResource(updated);
      setFallbackResourceId(null);
      setProcessingStage('Transcript indexed');
      setStatusMessage(
        `Processed "${file.name}" for "${updated.title}". AI study tools are unlocked.`,
      );
      await loadHistory();
      if (onImported) await onImported(updated);
    } catch (err) {
      setProcessingStage(null);
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Failed to process transcript or PDF file.',
      );
    } finally {
      setUploadingSupplement(false);
      setSupplementProgress(null);
    }
  }

  async function handleUploadLectureMedia(file: File, targetId?: string | null) {
    setUploadingSupplement(true);
    setSupplementProgress(5);
    setError(null);
    setStudyPackResult(null);
    setProcessingStage(
      `Uploading "${file.name}", extracting audio, and transcribing (${languageHint})...`,
    );
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('languageHint', languageHint);
      fd.append('sttProvider', sttProvider);

      let endpoint = '/resources/lecture-media';
      if (targetId) {
        endpoint = `/resources/${targetId}/media-transcribe`;
      } else {
        if (customTitle.trim()) fd.append('title', customTitle.trim());
        if (subjectId) fd.append('subjectId', subjectId);
        if (examId) fd.append('examId', examId);
        if (folderId) fd.append('folderId', folderId);
      }

      const updated = await uploadWithProgress<LearningResourceDTO>(
        endpoint,
        fd,
        (pct) => {
          setSupplementProgress(pct);
          if (pct >= 100) {
            setProcessingStage('Running speech-to-text & timestamp chunking...');
          }
        },
      );

      setImportedResource(updated);
      setFallbackResourceId(null);
      setStandaloneFallbackOpen(false);
      setProcessingStage('Media transcribed & indexed');
      setStatusMessage(
        `Transcribed "${file.name}"${
          updated.transcript?.fromCache ? ' (loaded from cache)' : ''
        } into ${updated.transcript?.segments.length ?? 0} timestamped segments.`,
      );
      await loadHistory();
      if (onImported) await onImported(updated);
    } catch (err) {
      setProcessingStage(null);
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Could not transcribe media file. Check STT settings or paste an existing transcript.',
      );
    } finally {
      setUploadingSupplement(false);
      setSupplementProgress(null);
    }
  }

  async function handleStartRecording() {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError(
        'Audio recording is not supported in this browser. Upload an MP3/WAV/M4A audio file instead.',
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordChunksRef.current = [];
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (recordTimerRef.current) {
          window.clearInterval(recordTimerRef.current);
          recordTimerRef.current = null;
        }
        const blob = new Blob(recordChunksRef.current, {
          type: mimeType || 'audio/webm',
        });
        setRecordedBlob(blob);
        if (recordedPreviewUrl) URL.revokeObjectURL(recordedPreviewUrl);
        setRecordedPreviewUrl(URL.createObjectURL(blob));
        setRecording(false);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(500);
      setRecordedBlob(null);
      setRecordingSeconds(0);
      setRecording(true);
      recordTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setError(
        'Microphone permission denied or no microphone detected. Allow mic access or upload an audio file.',
      );
    }
  }

  function handleStopRecording() {
    mediaRecorderRef.current?.stop();
  }

  async function handleUploadRecordedAudio(targetId?: string | null) {
    if (!recordedBlob) return;
    const file = new File([recordedBlob], `lecture-recording-${Date.now()}.webm`, {
      type: recordedBlob.type || 'audio/webm',
    });
    await handleUploadLectureMedia(file, targetId);
  }

  async function handleGenerateStudyPack(
    outputsOverride?: LectureStudyPackOutputKey[],
  ) {
    if (!importedResource) return;
    const requestedOutputs = outputsOverride ?? selectedPackOutputs;
    if (requestedOutputs.length === 0) {
      setError('Select at least one Study Pack output to generate.');
      return;
    }

    if (outputsOverride && outputsOverride.length === 1) {
      setRetryingPackKey(outputsOverride[0]!);
    } else {
      setGeneratingPack(true);
    }
    setError(null);

    try {
      const response = await aiApi.generateLectureStudyPack({
        resourceId: importedResource.id,
        outputs: requestedOutputs,
        preferredLanguage: packLanguage,
        forceRegenerate: Boolean(outputsOverride) || forceRegeneratePack,
      });

      setStudyPackResult((prev) => {
        if (!outputsOverride || !prev || prev.resourceId !== response.resourceId) {
          return response;
        }
        const merged = [...prev.items];
        for (const incoming of response.items) {
          const idx = merged.findIndex((x) => x.key === incoming.key);
          if (idx >= 0) merged[idx] = incoming;
          else merged.push(incoming);
        }
        return { ...response, items: merged };
      });
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Failed to generate Lecture Study Pack.',
      );
    } finally {
      setGeneratingPack(false);
      setRetryingPackKey(null);
    }
  }

  async function handleRetryImport(resourceId: string) {
    setError(null);
    try {
      await apiRequest(`/resources/${resourceId}/retry`, { method: 'POST' });
      setStatusMessage('Reprocessing started for imported lecture...');
      const refreshed = await apiRequest<LearningResourceDTO>(
        `/resources/${resourceId}`,
      );
      setImportedResource(refreshed);
      await loadHistory();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to retry processing.',
      );
    }
  }

  async function handleDeleteHistoryItem(resourceId: string) {
    setError(null);
    try {
      await apiRequest(`/resources/${resourceId}`, { method: 'DELETE' });
      if (importedResource?.id === resourceId) setImportedResource(null);
      if (fallbackResourceId === resourceId) setFallbackResourceId(null);
      await loadHistory();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to delete resource.',
      );
    }
  }

  function renderPackItemLink(item: LectureStudyPackItemResultDTO) {
    if (item.note) return `/ai/notes?resourceId=${importedResource?.id}&format=${item.note.noteFormat}`;
    if (item.mindMap) return `/ai/mind-maps?resourceId=${importedResource?.id}`;
    if (item.flashcardDeck) return `/ai/flashcards?resourceId=${importedResource?.id}`;
    if (item.quiz) return `/ai/quizzes?resourceId=${importedResource?.id}&type=MCQ_SINGLE`;
    return `/resources/${importedResource?.id}`;
  }

  const showFallbackPanel = Boolean(activeFallbackTarget) || standaloneFallbackOpen;

  return (
    <section
      aria-label="Import Learning Material"
      className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/25 p-5 sm:p-6 space-y-5 text-white"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="text-lg sm:text-xl font-bold text-white">
          Import Lecture Material
        </h2>

        {/* Option Switcher: YouTube Lecture vs My Coaching / Batch Lecture */}
        <div
          role="tablist"
          aria-label="Lecture Import Source Type"
          className="inline-flex rounded-xl bg-[#071B45] p-1 border border-[#C5D7FF]/20 self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={importMode === 'YOUTUBE_LECTURE'}
            onClick={() => setImportMode('YOUTUBE_LECTURE')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer transition ${
              importMode === 'YOUTUBE_LECTURE'
                ? 'bg-[#3B82F6] text-white'
                : 'text-[#C5D7FF] hover:text-white'
            }`}
          >
            <Youtube className="h-3.5 w-3.5" />
            YouTube Lecture
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={importMode === 'COACHING_BATCH'}
            onClick={() => setImportMode('COACHING_BATCH')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer transition ${
              importMode === 'COACHING_BATCH'
                ? 'bg-[#3B82F6] text-white'
                : 'text-[#C5D7FF] hover:text-white'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            Coaching / Batch
          </button>
        </div>
      </div>

      <form onSubmit={handleImport} className="space-y-3">
        <div className="flex flex-col lg:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#C5D7FF]/70 absolute left-3 top-3" />
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder={
                importMode === 'YOUTUBE_LECTURE'
                  ? 'Paste YouTube lecture, Shorts, or playlist URL (https://youtube.com/...)'
                  : 'Paste coaching / LMS / educational lecture URL (https://...)'
              }
              className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 pl-9 pr-3 py-2.5 text-sm text-white placeholder:text-[#C5D7FF]/55 focus:outline-none focus:border-[#3B82F6]"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handlePasteUrl()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-xs font-semibold text-[#C5D7FF] hover:text-white cursor-pointer"
            >
              <ClipboardPaste className="h-3.5 w-3.5 text-[#3B82F6]" />
              Paste URL
            </button>
            <button
              type="button"
              onClick={() => void handleDetectPlatform()}
              disabled={detecting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-xs font-semibold text-[#C5D7FF] hover:text-white cursor-pointer disabled:opacity-60"
            >
              {detecting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#3B82F6]" />
              ) : (
                <Globe className="h-3.5 w-3.5 text-[#3B82F6]" />
              )}
              Detect Platform
            </button>
            <button
              type="submit"
              disabled={importing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-600 cursor-pointer disabled:opacity-60"
            >
              {importing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              {importing ? 'Checking Subtitles...' : 'Import & Check Subtitles'}
            </button>
            <button
              type="button"
              onClick={() => {
                setStandaloneFallbackOpen((prev) => !prev);
                setFallbackTab('AUDIO');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/15 border border-amber-400/35 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
            >
              <Mic className="h-3.5 w-3.5" />
              Upload Audio / Video / Record
            </button>
            <label
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-xs font-semibold text-[#C5D7FF] hover:border-[#F98F08] hover:text-white cursor-pointer"
              title="Upload PDF/DOCX/PPTX/TXT notes or question file"
            >
              {directFileUploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F98F08]" />
              ) : (
                <FileUp className="h-3.5 w-3.5 text-[#F98F08]" />
              )}
              {directFileUploading ? 'Uploading...' : 'Upload PDF / Doc'}
              <input
                type="file"
                accept=".pdf,.docx,.pptx,.txt,.png,.jpg,.jpeg,.webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleDirectFileUpload(file);
                }}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1 rounded-xl bg-[#071B45] border border-[#C5D7FF]/20 px-3 py-2 text-xs font-semibold text-[#C5D7FF] hover:text-white cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>

        {/* Metadata Enrichment Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <input
            type="text"
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
            placeholder="Custom title (auto-detected if blank)"
            className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white placeholder:text-[#C5D7FF]/55"
          />
          <select
            aria-label="Select Subject"
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
          >
            <option value="">Subject (Optional)</option>
            {taxonomy.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Select Course or Exam"
            value={examId}
            onChange={(e) => setExamId(e.target.value)}
            className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
          >
            <option value="">Course / Exam (Optional)</option>
            {taxonomy.exams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Select Folder"
            value={folderId}
            onChange={(e) => setFolderId(e.target.value)}
            className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
          >
            <option value="">Folder (Optional)</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
          {!compact && (
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="Tags (comma separated)"
              className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white placeholder:text-[#C5D7FF]/55"
            />
          )}
        </div>
      </form>

      {/* Progress & Stage Indicator */}
      {(progress !== null || processingStage) && (
        <div className="space-y-1.5" role="status" aria-live="polite">
          <div className="flex items-center justify-between text-xs text-[#C5D7FF]">
            <span>
              {processingStage ??
                (importing
                  ? 'Detecting platform, checking accessible subtitles & indexing...'
                  : `Stage complete (${importedResource?.processingStatus ?? 'READY'})`)}
            </span>
            {progress !== null && (
              <span className="font-bold text-white">{progress}%</span>
            )}
          </div>
          {progress !== null && (
            <div className="h-2 w-full rounded-full bg-[#071B45] overflow-hidden">
              <div
                className="h-full bg-[#3B82F6] transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-red-500/20 border border-red-400/40 px-4 py-2.5 text-xs text-red-100 flex flex-wrap items-center justify-between gap-2"
        >
          <span className="flex-1">{error}</span>
          {importedResource && (
            <button
              type="button"
              onClick={() => void handleRetryImport(importedResource.id)}
              className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 font-semibold text-white hover:bg-white/25 cursor-pointer"
            >
              <RefreshCw className="h-3 w-3" /> Retry
            </button>
          )}
        </div>
      )}

      {statusMessage && (
        <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/35 px-4 py-2.5 text-xs text-emerald-100 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Subtitle-Unavailable Automatic Fallback Panel (Audio / Video / Record / Paste) */}
      {showFallbackPanel && (
        <div
          data-testid="subtitle-fallback-panel"
          className="rounded-xl bg-[#071B45] border border-amber-400/45 p-4 space-y-4"
        >
          <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-xs font-bold text-amber-200">
                    {activeFallbackTarget
                      ? `Add Audio, Video, or Transcript for "${activeFallbackTarget.title}"`
                      : 'Upload Audio / Video, Record, or Paste Transcript'}
                  </h3>
                </div>
              </div>
            <button
              type="button"
              onClick={() => {
                setFallbackResourceId(null);
                setStandaloneFallbackOpen(false);
              }}
              className="text-xs text-[#C5D7FF] hover:text-white cursor-pointer"
              aria-label="Dismiss transcript fallback"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 4 Fallback Method Tabs */}
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Fallback Transcription Options">
            {(
              [
                { id: 'AUDIO', label: 'Upload Audio (MP3/WAV/M4A)', icon: FileAudio },
                { id: 'VIDEO', label: 'Upload Video (MP4/WebM)', icon: FileVideo },
                { id: 'RECORD', label: 'Record Audio', icon: Mic },
                { id: 'PASTE', label: 'Paste Transcript / PDF', icon: ClipboardPaste },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={fallbackTab === t.id}
                  onClick={() => setFallbackTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer border transition ${
                    fallbackTab === t.id
                      ? 'bg-[#3B82F6] border-[#3B82F6] text-white'
                      : 'bg-[#102C5C] border-[#C5D7FF]/20 text-[#C5D7FF] hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Configurable Language & STT Engine Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-xl bg-[#102C5C]/70 border border-[#C5D7FF]/15 p-3 text-xs">
            <label className="space-y-1">
              <span className="text-[11px] text-[#C5D7FF]">Spoken Language</span>
              <select
                aria-label="Spoken Lecture Language"
                value={languageHint}
                onChange={(e) => setLanguageHint(e.target.value as SpeechLanguageHint)}
                className="w-full rounded-lg bg-[#071B45] border border-[#C5D7FF]/20 px-2.5 py-1.5 text-xs text-white"
              >
                <option value="auto">Auto (Hindi + English)</option>
                <option value="hinglish">Mixed Hindi-English (Hinglish)</option>
                <option value="en">English</option>
                <option value="hi">Hindi (हिन्दी)</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] text-[#C5D7FF]">Speech-to-Text Engine</span>
              <select
                aria-label="Speech-to-Text Provider"
                value={sttProvider}
                onChange={(e) => setSttProvider(e.target.value as SttProviderId)}
                className="w-full rounded-lg bg-[#071B45] border border-[#C5D7FF]/20 px-2.5 py-1.5 text-xs text-white"
              >
                <option value="auto">Auto (Configured STT)</option>
                <option value="groq_whisper">Groq Whisper</option>
                <option value="gemini">Gemini Audio Understanding</option>
              </select>
            </label>

            <div className="space-y-1">
              <span className="text-[11px] text-[#C5D7FF]">STT Status</span>
              <div className="text-[11px] text-[#C5D7FF] leading-snug pt-1">
                <span>
                  {sttAvailability?.providers
                    ?.filter((p) => p.configured)
                    .map((p) => p.label)
                    .join(' • ') || 'Configured automatically on server'}
                </span>
              </div>
            </div>
          </div>

          {/* Tab Contents */}
          {fallbackTab === 'AUDIO' && (
            <div className="rounded-xl bg-[#102C5C] border border-dashed border-[#3B82F6]/50 p-4 text-center space-y-2.5">
              <FileAudio className="h-6 w-6 text-[#3B82F6] mx-auto" />
              <div className="text-xs text-white font-semibold">
                Upload Audio (MP3, WAV, M4A, WebM)
              </div>
              <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-600 cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                {uploadingSupplement ? 'Transcribing...' : 'Choose Audio File'}
                <input
                  type="file"
                  accept=".mp3,.wav,.m4a,.ogg,.webm,audio/*"
                  disabled={uploadingSupplement}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      void handleUploadLectureMedia(file, activeFallbackTarget?.id);
                    }
                  }}
                />
              </label>
            </div>
          )}

          {fallbackTab === 'VIDEO' && (
            <div className="rounded-xl bg-[#102C5C] border border-dashed border-[#F98F08]/50 p-4 text-center space-y-2.5">
              <FileVideo className="h-6 w-6 text-[#F98F08] mx-auto" />
              <div className="text-xs text-white font-semibold">
                Upload Video (MP4, WebM)
              </div>
              <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#F98F08] px-4 py-2 text-xs font-semibold text-[#071B45] hover:opacity-90 cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                {uploadingSupplement ? 'Extracting & Transcribing...' : 'Choose Video File'}
                <input
                  type="file"
                  accept=".mp4,.webm,video/mp4,video/webm"
                  disabled={uploadingSupplement}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      void handleUploadLectureMedia(file, activeFallbackTarget?.id);
                    }
                  }}
                />
              </label>
            </div>
          )}

          {fallbackTab === 'RECORD' && (
            <div className="rounded-xl bg-[#102C5C] border border-[#C5D7FF]/25 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-white">
                    Record Lecture Audio with Microphone Permission
                  </div>
                  <div className="text-[11px] text-[#C5D7FF]">
                    Ideal for live classroom lectures or playing audio on another speaker.
                  </div>
                </div>
                <span className="font-mono text-xs font-bold text-[#93C5FD]">
                  {recording ? `REC ${formatRecClock(recordingSeconds)}` : formatRecClock(recordingSeconds)}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!recording ? (
                  <button
                    type="button"
                    disabled={uploadingSupplement}
                    onClick={() => void handleStartRecording()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer"
                  >
                    <Mic className="h-3.5 w-3.5" />
                    Start Recording
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStopRecording}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white text-[#071B45] px-3.5 py-2 text-xs font-bold cursor-pointer"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                    Stop Recording
                  </button>
                )}

                {recordedBlob && !recording && (
                  <button
                    type="button"
                    disabled={uploadingSupplement}
                    onClick={() => void handleUploadRecordedAudio(activeFallbackTarget?.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B82F6] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-600 cursor-pointer disabled:opacity-60"
                  >
                    {uploadingSupplement ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    Transcribe Recorded Audio
                  </button>
                )}
              </div>

              {recordedPreviewUrl && (
                <audio controls src={recordedPreviewUrl} className="w-full h-9" />
              )}
            </div>
          )}

          {fallbackTab === 'PASTE' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
              <div className="lg:col-span-8 space-y-2">
                <textarea
                  rows={4}
                  value={transcriptText}
                  onChange={(e) => setTranscriptText(e.target.value)}
                  placeholder="[00:00] Paste lecture transcript, WebVTT/SRT captions, or key timestamps here..."
                  className="w-full rounded-xl bg-[#102C5C] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white placeholder:text-[#C5D7FF]/55"
                />
                <button
                  type="button"
                  disabled={uploadingSupplement}
                  onClick={() => void handleUploadTranscriptText(activeFallbackTarget?.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B82F6] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-600 cursor-pointer disabled:opacity-60"
                >
                  {uploadingSupplement ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  Save Transcript
                </button>
              </div>

              <div className="lg:col-span-4 rounded-xl bg-[#102C5C] border border-dashed border-[#C5D7FF]/30 p-3 text-center space-y-2">
                <FileUp className="h-5 w-5 text-[#3B82F6] mx-auto" />
                <div className="text-[11px] text-[#C5D7FF]">
                  Or upload .PDF / .VTT / .SRT / .TXT
                </div>
                <label className="inline-block rounded-lg bg-[#071B45] border border-[#C5D7FF]/30 px-3 py-1.5 text-xs font-semibold text-white hover:border-[#3B82F6] cursor-pointer">
                  Choose File
                  <input
                    type="file"
                    accept=".pdf,.txt,.vtt,.srt"
                    disabled={uploadingSupplement || !activeFallbackTarget}
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file && activeFallbackTarget) {
                        void handleUploadSupplementFile(activeFallbackTarget.id, file);
                      }
                    }}
                  />
                </label>
              </div>
            </div>
          )}

          {supplementProgress !== null && (
            <div className="text-xs text-[#93C5FD] font-semibold">
              Media upload / transcription progress: {supplementProgress}%
            </div>
          )}
        </div>
      )}

      {/* Transcript Uncertainty / Scientific Term Caution Callouts */}
      {importedResource?.transcript &&
        ((importedResource.transcript.transcriptionWarnings?.length ?? 0) > 0 ||
          (importedResource.transcript.uncertainTerms?.length ?? 0) > 0) && (
          <div className="rounded-xl border border-amber-400/40 bg-amber-950/30 p-3.5 space-y-2 text-xs">
            <div className="font-bold text-amber-200 flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Transcription Cautions &amp; Uncertain Scientific Terms
            </div>
            {importedResource.transcript.transcriptionWarnings?.map((w, idx) => (
              <div key={idx} className="text-amber-100/90 text-[11px]">
                <strong>{w.timestampLabel ? `[${w.timestampLabel}] ` : ''}{w.category}:</strong>{' '}
                {w.message}
              </div>
            ))}
            {importedResource.transcript.uncertainTerms?.map((t, idx) => (
              <div key={idx} className="text-rose-100/95 text-[11px]">
                <strong>Verify Term &ldquo;{t.term}&rdquo;</strong>
                {t.timestampLabel ? ` @ ${t.timestampLabel}` : ''} — {t.suggestedCheck}
              </div>
            ))}
          </div>
        )}

      {/* Lecture Study Pack Generator (All 8 AI Outputs + Cache + Retry) */}
      {importedResource && (
        <div className="rounded-xl bg-[#071B45] border border-[#3B82F6]/45 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#3B82F6] flex items-center gap-1.5">
                <span>Lecture Study Pack Ready</span>
                {importedResource.transcript?.fromCache && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/35 px-2 py-0.5 text-[10px] text-emerald-200">
                    <Database className="h-2.5 w-2.5" /> Cached Transcript
                  </span>
                )}
              </div>
              <h3 className="text-sm font-bold text-white">{importedResource.title}</h3>
              {importedResource.transcript && (
                <div className="text-[11px] text-[#C5D7FF] mt-0.5">
                  Transcript: {importedResource.transcript.availabilityStatus} •{' '}
                  {importedResource.transcript.wordCount} words •{' '}
                  {importedResource.transcript.segments.length} timestamped segments
                  {importedResource.transcript.sttProvider
                    ? ` • STT: ${importedResource.transcript.sttProvider}`
                    : ''}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => handleMarkLectureCompleted(importedResource)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600/25 border border-emerald-400/40 px-3 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-emerald-600/35 cursor-pointer"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {completedIds[importedResource.id]
                ? 'Lecture Logged'
                : 'Mark Lecture Completed'}
            </button>
          </div>

          {hasAccessibleTranscript(importedResource) && (
            <div className="rounded-xl bg-[#102C5C]/70 border border-[#C5D7FF]/15 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">
                  One-Click Complete Lecture Study Pack (8 Outputs · Cached &amp; Timestamped)
                </span>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <select
                    aria-label="Study Pack Language"
                    value={packLanguage}
                    onChange={(e) => setPackLanguage(e.target.value as 'English' | 'Hindi')}
                    className="rounded-lg bg-[#071B45] border border-[#C5D7FF]/20 px-2 py-1 text-xs text-white"
                  >
                    <option value="English">English Notes</option>
                    <option value="Hindi">Hindi Notes</option>
                  </select>
                  <label className="inline-flex items-center gap-1 text-[11px] text-[#C5D7FF] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={forceRegeneratePack}
                      onChange={(e) => setForceRegeneratePack(e.target.checked)}
                    />
                    Regenerate
                  </label>
                  <button
                    type="button"
                    disabled={generatingPack}
                    onClick={() => void handleGenerateStudyPack()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B82F6] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-600 cursor-pointer disabled:opacity-60"
                  >
                    {generatingPack ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    {generatingPack ? 'Generating Pack...' : 'Generate Study Pack'}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {STUDY_PACK_OPTIONS.map((opt) => {
                  const checked = selectedPackOutputs.includes(opt.key);
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() =>
                        setSelectedPackOutputs((prev) =>
                          prev.includes(opt.key)
                            ? prev.filter((k) => k !== opt.key)
                            : [...prev, opt.key],
                        )
                      }
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold cursor-pointer transition ${
                        checked
                          ? 'bg-[#3B82F6]/25 border-[#3B82F6] text-white'
                          : 'bg-[#071B45] border-[#C5D7FF]/20 text-[#C5D7FF]/70'
                      }`}
                    >
                      {checked ? '✓ ' : ''}
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {studyPackResult && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-1">
                  {studyPackResult.items.map((item) => {
                    const label =
                      STUDY_PACK_OPTIONS.find((o) => o.key === item.key)?.label ?? item.key;
                    return (
                      <div
                        key={item.key}
                        className={`rounded-lg border p-2 text-[11px] flex items-center justify-between gap-2 ${
                          item.status === 'SUCCESS'
                            ? 'bg-[#071B45] border-emerald-400/35'
                            : 'bg-red-950/40 border-red-400/40'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate">{label}</div>
                          <div className="text-[10px] text-[#C5D7FF]">
                            {item.status === 'SUCCESS'
                              ? item.fromCache
                                ? 'Saved'
                                : 'Generated'
                              : item.errorMessage?.slice(0, 60) ?? 'Failed'}
                          </div>
                        </div>
                        {item.status === 'SUCCESS' ? (
                          <Link
                            to={renderPackItemLink(item)}
                            className="shrink-0 rounded bg-[#3B82F6] px-2 py-0.5 font-semibold text-white"
                          >
                            Open
                          </Link>
                        ) : (
                          <button
                            type="button"
                            disabled={retryingPackKey === item.key}
                            onClick={() => void handleGenerateStudyPack([item.key])}
                            className="shrink-0 rounded bg-amber-500/25 px-2 py-0.5 font-semibold text-amber-200 cursor-pointer"
                          >
                            {retryingPackKey === item.key ? '...' : 'Retry'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-1.5 text-[11px]">
            <Link
              to={`/ai/notes?resourceId=${importedResource.id}&format=DETAILED`}
              className="rounded-lg bg-[#102C5C] border border-[#C5D7FF]/20 px-2.5 py-1.5 font-semibold text-white hover:border-[#3B82F6]"
            >
              Complete Notes
            </Link>
            <Link
              to={`/ai/notes?resourceId=${importedResource.id}&format=VERY_SHORT`}
              className="rounded-lg bg-[#102C5C] border border-[#C5D7FF]/20 px-2.5 py-1.5 font-semibold text-white hover:border-[#3B82F6]"
            >
              Short Notes
            </Link>
            <Link
              to={`/ai/notes?resourceId=${importedResource.id}&format=LAST_MINUTE_REVISION`}
              className="rounded-lg bg-[#102C5C] border border-[#C5D7FF]/20 px-2.5 py-1.5 font-semibold text-white hover:border-[#3B82F6]"
            >
              Revision Notes
            </Link>
            <Link
              to={`/ai/notes?resourceId=${importedResource.id}&format=FORMULA_SHEET`}
              className="rounded-lg bg-[#102C5C] border border-[#C5D7FF]/20 px-2.5 py-1.5 font-semibold text-white hover:border-[#3B82F6]"
            >
              Formula Sheets
            </Link>
            <Link
              to={`/ai/notes?resourceId=${importedResource.id}&format=IMPORTANT_DEFINITIONS`}
              className="rounded-lg bg-[#102C5C] border border-[#C5D7FF]/20 px-2.5 py-1.5 font-semibold text-white hover:border-[#3B82F6]"
            >
              Definitions
            </Link>
            <Link
              to={`/ai/mind-maps?resourceId=${importedResource.id}`}
              className="rounded-lg bg-[#102C5C] border border-[#C5D7FF]/20 px-2.5 py-1.5 font-semibold text-white hover:border-[#3B82F6]"
            >
              Mind Maps
            </Link>
            <Link
              to={`/ai/flashcards?resourceId=${importedResource.id}`}
              className="rounded-lg bg-[#102C5C] border border-[#C5D7FF]/20 px-2.5 py-1.5 font-semibold text-white hover:border-[#3B82F6]"
            >
              Flashcards
            </Link>
            <Link
              to={`/ai/quizzes?resourceId=${importedResource.id}&type=MCQ_SINGLE`}
              className="rounded-lg bg-[#102C5C] border border-[#C5D7FF]/20 px-2.5 py-1.5 font-semibold text-white hover:border-[#3B82F6]"
            >
              NEET MCQs
            </Link>
            <Link
              to={`/ai/tutor?resourceId=${importedResource.id}`}
              className="rounded-lg bg-[#3B82F6] px-2.5 py-1.5 font-semibold text-white hover:bg-blue-600"
            >
              Detailed Solutions &amp; Doubt Chat
            </Link>
          </div>
        </div>
      )}

      {/* Platform Detection Card */}
      {detection && (
        <div className="rounded-xl bg-[#071B45] border border-[#3B82F6]/40 p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#3B82F6]/20 border border-[#3B82F6]/40 px-2.5 py-0.5 text-[11px] font-bold text-white">
                {detection.platformName}
              </span>
              <span className="rounded-full bg-[#102C5C] px-2.5 py-0.5 text-[11px] text-[#C5D7FF]">
                Type: {detection.lectureType}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  detection.accessState === 'PUBLIC'
                    ? 'bg-emerald-500/20 text-emerald-200'
                    : 'bg-amber-500/20 text-amber-200'
                }`}
              >
                Access: {detection.accessState}
              </span>
            </div>
            <span className="text-[11px] text-[#C5D7FF]">{detection.domain}</span>
          </div>
          {detection.suggestedTitle && (
            <div className="text-sm font-bold text-white">{detection.suggestedTitle}</div>
          )}
          <p className="text-xs text-[#C5D7FF] leading-relaxed">{detection.statusNote}</p>
        </div>
      )}

      {/* Imported Resources History */}
      <div className="pt-2 border-t border-[#C5D7FF]/15 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[#3B82F6]" />
            Imported Lectures &amp; Media ({history.length})
          </h3>
          <Link
            to="/library"
            className="text-xs font-semibold text-[#3B82F6] hover:underline"
          >
            Open My Learning Library →
          </Link>
        </div>

        {loadingHistory ? (
          <div className="flex items-center gap-2 text-xs text-[#C5D7FF] py-2">
            <Loader2 className="h-4 w-4 animate-spin text-[#3B82F6]" />
            Loading imported lecture history...
          </div>
        ) : history.length === 0 ? (
          <p className="text-xs text-[#C5D7FF]">
            No lectures or lecture audio/video imported yet. Paste a link or upload media above.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {history.slice(0, compact ? 4 : 6).map((item) => (
              <article
                key={item.id}
                className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/20 p-3.5 flex flex-col justify-between gap-2.5"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#102C5C] px-2 py-0.5 text-[10px] font-bold text-[#C5D7FF]">
                      {item.sourcePlatform ?? item.resourceType}
                      {item.source?.lectureType ? ` • ${item.source.lectureType}` : ''}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        item.processingStatus === 'INDEXED'
                          ? 'bg-emerald-500/20 text-emerald-200'
                          : item.processingStatus === 'FAILED'
                            ? 'bg-red-500/20 text-red-200'
                            : 'bg-blue-500/20 text-blue-200'
                      }`}
                    >
                      {item.processingStatus}
                    </span>
                  </div>

                  <Link
                    to={`/resources/${item.id}`}
                    className="block text-sm font-bold text-white hover:text-[#3B82F6] truncate"
                  >
                    {item.title}
                  </Link>

                  <div className="flex flex-wrap gap-1.5 text-[10px] text-[#C5D7FF]">
                    {item.source?.channelName && (
                      <span>Channel: {item.source.channelName}</span>
                    )}
                    {item.transcript && (
                      <span
                        className={
                          hasAccessibleTranscript(item)
                            ? 'text-emerald-300'
                            : 'text-amber-300'
                        }
                      >
                        Transcript: {item.transcript.availabilityStatus}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#C5D7FF]/10">
                  <div className="flex flex-wrap gap-1.5">
                    <Link
                      to={`/resources/${item.id}`}
                      className="rounded-lg bg-[#102C5C] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#3B82F6]"
                    >
                      Notes &amp; AI
                    </Link>
                    <Link
                      to={`/ai/tutor?resourceId=${item.id}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#102C5C] px-2.5 py-1 text-[11px] font-semibold text-[#C5D7FF] hover:text-white"
                    >
                      <MessageSquare className="h-3 w-3 text-[#3B82F6]" />
                      Ask AI
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleMarkLectureCompleted(item)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/30 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {completedIds[item.id] ? 'Completed' : 'Mark Done'}
                    </button>
                    {!hasAccessibleTranscript(item) && (
                      <button
                        type="button"
                        onClick={() => {
                          setFallbackResourceId(item.id);
                          setFallbackTab('AUDIO');
                        }}
                        className="rounded-lg bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/30 cursor-pointer"
                      >
                        Transcribe Audio / Transcript
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    {item.externalUrl && (
                      <a
                        href={item.externalUrl}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Open ${item.title}`}
                        className="p-1 text-[#C5D7FF] hover:text-white"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleRetryImport(item.id)}
                      aria-label={`Reprocess ${item.title}`}
                      className="p-1 text-[#C5D7FF] hover:text-white cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteHistoryItem(item.id)}
                      aria-label={`Delete ${item.title}`}
                      className="p-1 text-red-300 hover:text-red-200 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
