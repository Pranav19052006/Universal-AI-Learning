import {
  type ExtractedPageContentDTO,
  type LearningResourceDTO,
} from '@universal-ai-learning/shared';
import {
  ArrowLeft,
  Brain,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  FileText,
  FileUp,
  Layers,
  Loader2,
  MessageSquareText,
  Network,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import {
  isPlayableTelemetrySupported,
  LectureVideoPlayer,
  type LecturePlayerHandle,
} from '../components/LectureVideoPlayer';
import {
  SmartLectureStudyTimer,
  type SmartLectureTimerHandle,
} from '../components/SmartLectureStudyTimer';
import { usePageMeta } from '../hooks/usePageMeta';
import {
  ApiClientError,
  apiRequest,
  fetchAuthorizedBlob,
  uploadWithProgress,
} from '../lib/apiClient';

export function ResourceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [resource, setResource] = useState<LearningResourceDTO | null>(null);
  const [pages, setPages] = useState<ExtractedPageContentDTO[]>([]);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editTags, setEditTags] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [transcriptInput, setTranscriptInput] = useState('');
  const [uploadingSupplement, setUploadingSupplement] = useState(false);
  const [supplementProgress, setSupplementProgress] = useState<number | null>(null);
  const [restoredPosition, setRestoredPosition] = useState(0);
  const [unsupportedPlaybackMsg, setUnsupportedPlaybackMsg] = useState<string | null>(
    null,
  );
  const playerRef = useRef<LecturePlayerHandle | null>(null);
  const timerRef = useRef<SmartLectureTimerHandle | null>(null);

  usePageMeta(
    resource?.title ?? 'Resource Detail',
    'Inspect resource metadata, document preview, and page-by-page extracted content.',
  );

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [resData, contentData] = await Promise.all([
        apiRequest<LearningResourceDTO>(`/resources/${id}`),
        apiRequest<ExtractedPageContentDTO[]>(`/resources/${id}/content`),
      ]);
      setResource(resData);
      setPages(contentData);
      setEditTitle(resData.title);
      setEditDesc(resData.description ?? '');
      setEditTags(resData.tags.join(', '));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load resource');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  // Securely fetch inline preview blob for PDF or Image scoped to X-Device-Id
  useEffect(() => {
    if (!resource?.file) return;
    const previewable =
      resource.resourceType === 'PDF' || resource.resourceType === 'IMAGE';
    if (!previewable) return;

    let activeUrl: string | null = null;
    fetchAuthorizedBlob(`/resources/${resource.id}/download?inline=true`)
      .then((blob) => {
        activeUrl = URL.createObjectURL(blob);
        setPreviewBlobUrl(activeUrl);
      })
      .catch(() => {
        // Preview optional
      });

    return () => {
      if (activeUrl) URL.revokeObjectURL(activeUrl);
    };
  }, [resource]);

  async function handleSaveMetadata(e: FormEvent) {
    e.preventDefault();
    if (!id) return;
    setSaving(true);
    setMessage(null);
    try {
      const updated = await apiRequest<LearningResourceDTO>(`/resources/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: editTitle.trim(),
          description: editDesc.trim() || null,
          tags: editTags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
        }),
      });
      setResource(updated);
      setMessage('Metadata updated.');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Update failed');
    } finally {
      setSaving(false);
    }
  }

  async function handleRetry() {
    if (!id) return;
    setMessage(null);
    try {
      await apiRequest(`/resources/${id}/retry`, { method: 'POST' });
      setMessage('Reprocessing queued.');
      window.setTimeout(() => void loadDetail(), 1200);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Retry failed');
    }
  }

  async function handleDelete() {
    if (!id) return;
    await apiRequest(`/resources/${id}`, { method: 'DELETE' });
    navigate('/resources', { replace: true });
  }

  async function handleDownload() {
    if (!resource) return;
    try {
      const blob = await fetchAuthorizedBlob(`/resources/${resource.id}/download`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = resource.file?.originalFilename ?? resource.title;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Download failed.');
    }
  }

  async function handleUploadTranscriptText() {
    if (!id || !transcriptInput.trim()) return;
    setUploadingSupplement(true);
    setError(null);
    setMessage(null);
    try {
      await apiRequest<LearningResourceDTO>(`/resources/${id}/transcript`, {
        method: 'POST',
        body: JSON.stringify({ transcriptText: transcriptInput.trim() }),
      });
      setTranscriptInput('');
      setMessage('Transcript saved and indexed for AI study workflows.');
      await loadDetail();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Unable to save transcript.',
      );
    } finally {
      setUploadingSupplement(false);
    }
  }

  async function handleUploadSupplementFile(file: File) {
    if (!id) return;
    setUploadingSupplement(true);
    setSupplementProgress(0);
    setError(null);
    setMessage(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      await uploadWithProgress<LearningResourceDTO>(
        `/resources/${id}/transcript`,
        fd,
        setSupplementProgress,
      );
      setMessage(`Processed "${file.name}" and updated indexed study content.`);
      await loadDetail();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Failed to process transcript/PDF supplement.',
      );
    } finally {
      setUploadingSupplement(false);
      setSupplementProgress(null);
    }
  }

  return (
    <AppShell
      surface="navy"
      headerSlot={
        <Link
          to="/resources"
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-[#00205C] px-3.5 py-2 text-xs font-semibold text-[#C7DCFF] hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Library
        </Link>
      }
    >
      <div className="mx-auto max-w-6xl space-y-6">
        {loading ? (
          <div className="rounded-2xl bg-[#102C5C] p-12 flex items-center justify-center gap-3 text-[#C5D7FF]">
            <Loader2 className="h-5 w-5 animate-spin text-[#3B82F6]" />
            <span>Loading resource...</span>
          </div>
        ) : error || !resource ? (
          <div className="rounded-2xl bg-red-500/20 border border-red-400/40 p-6 text-sm text-red-100">
            {error ?? 'Resource not found.'}
          </div>
        ) : (
          <>
            <section className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="rounded-full bg-[#071B45] px-2.5 py-0.5 font-bold text-[#3B82F6]">
                    {resource.resourceType}
                  </span>
                  <span className="rounded-full bg-[#071B45] px-2.5 py-0.5 font-bold text-[#C5D7FF]">
                    {resource.processingStatus}
                  </span>
                  {resource.latestJob?.ocrUsed && (
                    <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-semibold text-emerald-200">
                      OCR Applied
                    </span>
                  )}
                </div>
                <h1 className="mt-2 text-2xl font-extrabold">{resource.title}</h1>
                {resource.latestJob?.errorMessage && (
                  <p className="mt-2 text-xs text-amber-200">
                    Processing note: {resource.latestJob.errorMessage}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {(resource.file || resource.externalUrl) && (
                  <button
                    type="button"
                    onClick={() => void handleRetry()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#071B45] border border-[#C5D7FF]/30 px-3.5 py-2 text-xs font-semibold text-[#C5D7FF] hover:text-white cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Reprocess
                  </button>
                )}
                {resource.file && (
                  <button
                    type="button"
                    onClick={() => void handleDownload()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </button>
                )}
                {resource.externalUrl && (
                  <a
                    href={resource.externalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open Source Link
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => void handleDelete()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-500/20 border border-red-400/40 px-3.5 py-2 text-xs font-semibold text-red-200 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </section>

            {message && (
              <div className="rounded-xl bg-emerald-500/20 border border-emerald-400/40 px-4 py-3 text-sm text-emerald-100">
                {message}
              </div>
            )}

            {/* Embedded Synchronized Lecture Player + Smart Study Timer */}
            {(resource.externalUrl || resource.source) && (
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-8">
                  <LectureVideoPlayer
                    ref={playerRef}
                    resource={resource}
                    initialPositionSeconds={restoredPosition}
                    onDurationReady={(dur) => timerRef.current?.handleDurationReady(dur)}
                    onPositionUpdate={(pos) =>
                      timerRef.current?.handlePositionUpdate(pos)
                    }
                    onPlay={(pos) => timerRef.current?.handleVideoPlay(pos)}
                    onPause={(pos) => timerRef.current?.handleVideoPause(pos)}
                    onEnded={() => timerRef.current?.handleVideoEnded()}
                    onSeek={(prevPos, newPos) =>
                      timerRef.current?.handleSeek(prevPos, newPos)
                    }
                    onUnsupportedReason={(msg) => setUnsupportedPlaybackMsg(msg)}
                  />
                </div>
                <div className="lg:col-span-4 lg:sticky lg:top-4">
                  <SmartLectureStudyTimer
                    ref={timerRef}
                    resourceId={resource.id}
                    lectureTitle={resource.title}
                    playerRef={playerRef}
                    telemetrySupported={isPlayableTelemetrySupported(resource)}
                    onRestoredPosition={(sec) => setRestoredPosition(sec)}
                  />
                </div>
              </section>
            )}

            {/* Lecture Source & AI Study Transformations */}
            <section className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-4">
              {resource.source && (
                <div className="rounded-xl bg-[#071B45] border border-[#3B82F6]/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-full bg-[#3B82F6]/20 px-2.5 py-0.5 font-bold text-white">
                        {resource.source.platformName}
                      </span>
                      <span className="rounded-full bg-[#102C5C] px-2.5 py-0.5 text-[#C5D7FF]">
                        {resource.source.lectureType}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-semibold ${
                          resource.source.accessState === 'PUBLIC'
                            ? 'bg-emerald-500/20 text-emerald-200'
                            : 'bg-amber-500/20 text-amber-200'
                        }`}
                      >
                        Access: {resource.source.accessState}
                      </span>
                      {resource.transcript && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-semibold ${
                            resource.transcript.availabilityStatus === 'AVAILABLE'
                              ? 'bg-emerald-500/20 text-emerald-200'
                              : 'bg-amber-500/20 text-amber-200'
                          }`}
                        >
                          Transcript: {resource.transcript.availabilityStatus}
                        </span>
                      )}
                    </div>
                    {resource.source.channelName && (
                      <div className="text-xs text-[#C5D7FF]">
                        Channel / Instructor: {resource.source.channelName}
                      </div>
                    )}
                    {resource.transcript?.availabilityMessage && (
                      <p className="text-xs text-[#C5D7FF]">
                        {resource.transcript.availabilityMessage}
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div>
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#3B82F6]" />
                  Transform Resource into AI Study Outputs
                </h2>
                {pages.length === 0 ? (
                  <p className="mt-1 text-xs text-amber-200">
                    Upload a transcript or accessible PDF below (or finish processing) to
                    generate grounded notes, mind maps, flashcards, and quizzes from this
                    resource.
                  </p>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link
                      to={`/ai/notes?resourceId=${resource.id}&format=VERY_SHORT`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#071B45] border border-[#3B82F6]/40 px-3 py-2 text-xs font-semibold text-white hover:bg-[#3B82F6]"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Short Notes
                    </Link>
                    <Link
                      to={`/ai/notes?resourceId=${resource.id}&format=DETAILED`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#071B45] border border-[#3B82F6]/40 px-3 py-2 text-xs font-semibold text-white hover:bg-[#3B82F6]"
                    >
                      Detailed Notes
                    </Link>
                    <Link
                      to={`/ai/notes?resourceId=${resource.id}&format=TOPIC_WISE`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#071B45] border border-[#3B82F6]/40 px-3 py-2 text-xs font-semibold text-white hover:bg-[#3B82F6]"
                    >
                      Topic-Wise Notes
                    </Link>
                    <Link
                      to={`/ai/notes?resourceId=${resource.id}&format=FORMULA_SHEET`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#071B45] border border-[#3B82F6]/40 px-3 py-2 text-xs font-semibold text-white hover:bg-[#3B82F6]"
                    >
                      Formula Sheet
                    </Link>
                    <Link
                      to={`/ai/notes?resourceId=${resource.id}&format=IMPORTANT_DEFINITIONS`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#071B45] border border-[#3B82F6]/40 px-3 py-2 text-xs font-semibold text-white hover:bg-[#3B82F6]"
                    >
                      Important Definitions
                    </Link>
                    <Link
                      to={`/ai/mind-maps?resourceId=${resource.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#071B45] border border-[#3B82F6]/40 px-3 py-2 text-xs font-semibold text-white hover:bg-[#3B82F6]"
                    >
                      <Network className="h-3.5 w-3.5" />
                      Mind Map
                    </Link>
                    <Link
                      to={`/ai/flashcards?resourceId=${resource.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#071B45] border border-[#3B82F6]/40 px-3 py-2 text-xs font-semibold text-white hover:bg-[#3B82F6]"
                    >
                      <Layers className="h-3.5 w-3.5" />
                      Flashcards
                    </Link>
                    <Link
                      to={`/ai/quizzes?resourceId=${resource.id}&qType=MCQ_SINGLE`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#071B45] border border-[#3B82F6]/40 px-3 py-2 text-xs font-semibold text-white hover:bg-[#3B82F6]"
                    >
                      <ClipboardCheck className="h-3.5 w-3.5" />
                      MCQs
                    </Link>
                    <Link
                      to={`/ai/quizzes?resourceId=${resource.id}&qType=ASSERTION_REASON`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#071B45] border border-[#3B82F6]/40 px-3 py-2 text-xs font-semibold text-white hover:bg-[#3B82F6]"
                    >
                      Assertion &amp; Reason
                    </Link>
                    <Link
                      to={`/ai/quizzes?resourceId=${resource.id}&qType=MIXED`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#071B45] border border-[#3B82F6]/40 px-3 py-2 text-xs font-semibold text-white hover:bg-[#3B82F6]"
                    >
                      AI PYQ-Style Practice
                    </Link>
                    <Link
                      to={`/ai/revision?resourceId=${resource.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#071B45] border border-[#3B82F6]/40 px-3 py-2 text-xs font-semibold text-white hover:bg-[#3B82F6]"
                    >
                      Revision Test Plan
                    </Link>
                    <Link
                      to={`/ai/document-chat?resourceId=${resource.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-3 py-2 text-xs font-semibold text-white hover:bg-blue-600"
                    >
                      <MessageSquareText className="h-3.5 w-3.5" />
                      Doubt Chat (RAG)
                    </Link>
                    <Link
                      to={`/ai/tutor?resourceId=${resource.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#071B45] border border-[#C5D7FF]/30 px-3 py-2 text-xs font-semibold text-[#C5D7FF] hover:text-white"
                    >
                      <Brain className="h-3.5 w-3.5 text-[#3B82F6]" />
                      AI Doubt Tutor
                    </Link>
                  </div>
                )}
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Metadata Form */}
              <form
                onSubmit={handleSaveMetadata}
                className="rounded-2xl bg-white text-[#071B45] p-6 space-y-4 self-start"
              >
                <h2 className="text-base font-bold">Resource Metadata</h2>
                <div>
                  <label className="block text-xs font-semibold mb-1">Title</label>
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full rounded-xl border border-[#C5D7FF] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Description</label>
                  <textarea
                    rows={3}
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    className="w-full rounded-xl border border-[#C5D7FF] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Tags (comma separated)
                  </label>
                  <input
                    type="text"
                    value={editTags}
                    onChange={(e) => setEditTags(e.target.value)}
                    className="w-full rounded-xl border border-[#C5D7FF] px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full rounded-xl bg-[#3B82F6] py-2.5 text-sm font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Save className="h-4 w-4" />
                  Save Metadata
                </button>
              </form>

              {/* Document Preview & Extracted Content */}
              <div className="lg:col-span-2 space-y-6">
                {previewBlobUrl && resource.resourceType === 'PDF' && (
                  <section className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4">
                    <h2 className="text-sm font-bold mb-3">Document Preview</h2>
                    <iframe
                      title={resource.title}
                      src={previewBlobUrl}
                      className="w-full h-96 rounded-xl bg-white"
                    />
                  </section>
                )}

                {previewBlobUrl && resource.resourceType === 'IMAGE' && (
                  <section className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4">
                    <h2 className="text-sm font-bold mb-3">Image Preview</h2>
                    <img
                      src={previewBlobUrl}
                      alt={resource.title}
                      className="max-h-96 rounded-xl mx-auto object-contain"
                    />
                  </section>
                )}

                <section className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold">
                      Extracted Content (Part 7 AI Engine Ready)
                    </h2>
                    <span className="text-xs text-[#C5D7FF]">
                      {pages.length} page / section block(s)
                    </span>
                  </div>

                  {resource.externalUrl && pages.length === 0 ? (
                    <div className="rounded-xl bg-[#071B45] p-4 text-sm text-[#C5D7FF]">
                      {typeof resource.metadata?.transcriptMessage === 'string'
                        ? resource.metadata.transcriptMessage
                        : 'External learning link saved. Transcript unavailable.'}
                    </div>
                  ) : pages.length === 0 ? (
                    <p className="text-sm text-[#C5D7FF]">
                      No extracted text stored yet. Check processing status or retry if
                      needed.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {pages.map((p) => (
                        <article
                          key={p.id}
                          className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/15 p-4"
                        >
                          <div className="flex items-center justify-between text-xs text-[#C5D7FF] mb-2">
                            <span className="font-bold text-[#3B82F6]">
                              Page / Slide {p.pageNumber}
                            </span>
                            <span>
                              {p.sourceMethod} • {p.wordCount} words
                            </span>
                          </div>
                          <p className="text-sm text-white/95 whitespace-pre-wrap leading-relaxed">
                            {p.contentText}
                          </p>
                        </article>
                      ))}
                    </div>
                  )}

                  {/* Manual Transcript / Accessible PDF Fallback Upload */}
                  {resource.externalUrl && (
                    <div className="rounded-xl bg-[#071B45] border border-[#3B82F6]/30 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                          <FileUp className="h-4 w-4 text-[#3B82F6]" />
                          Upload Transcript or Accessible Lecture PDF Fallback
                        </h3>
                        <label className="rounded-lg bg-[#102C5C] border border-[#C5D7FF]/30 px-3 py-1.5 text-xs font-semibold text-white hover:border-[#3B82F6] cursor-pointer">
                          Upload .PDF / .VTT / .SRT / .TXT
                          <input
                            type="file"
                            accept=".pdf,.txt,.vtt,.srt"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) void handleUploadSupplementFile(file);
                            }}
                          />
                        </label>
                      </div>
                      {supplementProgress !== null && (
                        <div className="text-xs text-[#3B82F6]">
                          Uploading supplement: {supplementProgress}%
                        </div>
                      )}
                      <textarea
                        rows={3}
                        value={transcriptInput}
                        onChange={(e) => setTranscriptInput(e.target.value)}
                        placeholder="Paste timestamped transcript cues (e.g. [01:20] Newton's Second Law) or WebVTT text..."
                        className="w-full rounded-xl bg-[#102C5C] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
                      />
                      <button
                        type="button"
                        disabled={uploadingSupplement || !transcriptInput.trim()}
                        onClick={() => void handleUploadTranscriptText()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-600 disabled:opacity-50 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {uploadingSupplement ? 'Indexing...' : 'Save Transcript & Index'}
                      </button>
                    </div>
                  )}

                  {/* Timestamped Transcript Segments */}
                  {resource.transcript?.segments &&
                    resource.transcript.segments.length > 0 && (
                      <div className="space-y-2 pt-2 border-t border-[#C5D7FF]/15">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[#C5D7FF]">
                          Timestamped Lecture Segments ({resource.transcript.segments.length})
                        </h3>
                        <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                          {resource.transcript.segments.map((seg, i) => (
                            <div
                              key={`${seg.startSeconds}-${i}`}
                              className="rounded-lg bg-[#071B45] px-3 py-2 text-xs flex items-start gap-2.5"
                            >
                              {resource.externalUrl ? (
                                !unsupportedPlaybackMsg &&
                                (resource.sourcePlatform === 'YOUTUBE' ||
                                  /\.(mp4|webm|ogg|m4v)(\?|#|$)/i.test(
                                    resource.externalUrl,
                                  )) ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      playerRef.current?.seekTo(seg.startSeconds)
                                    }
                                    className="font-mono font-bold text-[#3B82F6] hover:underline shrink-0 cursor-pointer"
                                    title="Jump player to timestamp"
                                  >
                                    {seg.label}
                                  </button>
                                ) : (
                                  <a
                                    href={
                                      resource.sourcePlatform === 'YOUTUBE'
                                        ? `${resource.externalUrl}${
                                            resource.externalUrl.includes('?')
                                              ? '&'
                                              : '?'
                                          }t=${Math.floor(seg.startSeconds)}s`
                                        : resource.externalUrl
                                    }
                                    target="_blank"
                                    rel="noreferrer"
                                    className="font-mono font-bold text-[#3B82F6] hover:underline shrink-0"
                                  >
                                    {seg.label}
                                  </a>
                                )
                              ) : (
                                <span className="font-mono font-bold text-[#3B82F6] shrink-0">
                                  {seg.label}
                                </span>
                              )}
                              <span className="text-white/90">{seg.text}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                </section>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
