import type {
  AIConversationDTO,
  ExplanationLevel,
  ExplanationStyle,
  LearningResourceDTO,
  NeetDoubtQuestionType,
  NeetSubjectTag,
  TutorFollowUpAction,
} from '@universal-ai-learning/shared';
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  ImagePlus,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AIWorkspaceShell } from '../../components/AIWorkspaceShell';
import { MathText } from '../../components/MathText';
import { VidyaVigyanWelcomeCard } from '../../components/VidyaVigyanWelcomeCard';
import { useLanguage } from '../../context/LanguageContext';
import { usePageMeta } from '../../hooks/usePageMeta';
import { aiApi } from '../../lib/aiApi';
import { ApiClientError, apiRequest, uploadWithProgress } from '../../lib/apiClient';

const FOLLOW_UP_ACTIONS: Array<{ action: TutorFollowUpAction; label: string }> = [
  { action: 'SIMPLER', label: 'Simpler Explanation' },
  { action: 'EXAMPLE', label: 'Give Example' },
  { action: 'ANALOGY', label: 'Use Analogy' },
  { action: 'MATH_STEPS', label: 'Math Steps' },
  { action: 'CODE_EXPLAIN', label: 'Explain Code' },
];

const NEET_SUBJECT_OPTIONS: Array<{ value: NeetSubjectTag; label: string }> = [
  { value: 'GENERAL', label: 'NEET Combined (Auto)' },
  { value: 'PHYSICS', label: 'Physics' },
  { value: 'CHEMISTRY_PHYSICAL', label: 'Physical Chemistry' },
  { value: 'CHEMISTRY_ORGANIC', label: 'Organic Chemistry' },
  { value: 'CHEMISTRY_INORGANIC', label: 'Inorganic Chemistry' },
  { value: 'BIOLOGY_BOTANY', label: 'Biology — Botany' },
  { value: 'BIOLOGY_ZOOLOGY', label: 'Biology — Zoology' },
];

const NEET_QUESTION_TYPE_OPTIONS: Array<{
  value: NeetDoubtQuestionType;
  label: string;
}> = [
  { value: 'GENERAL', label: 'General Concept / Doubt' },
  { value: 'PHYSICS_NUMERICAL', label: 'Physics Numerical' },
  { value: 'CHEMISTRY_REACTION', label: 'Chemistry Reaction / Stoichiometry' },
  { value: 'ORGANIC_MECHANISM', label: 'Organic Mechanism' },
  { value: 'INORGANIC_CONCEPT', label: 'Inorganic Concept / Trend' },
  { value: 'BIOLOGY_NCERT', label: 'Biology & NCERT Line' },
  { value: 'ASSERTION_REASON', label: 'Assertion & Reason' },
  { value: 'MCQ', label: 'Multiple-Choice Question (MCQ)' },
  { value: 'IMAGE_OCR', label: 'Image / Photo Question' },
];

function toStudentFriendlyError(err: unknown): string {
  if (err instanceof ApiClientError) {
    if (
      err.code === 'AI_TUTOR_UNAVAILABLE' ||
      err.code === 'PAID_MODEL_BLOCKED' ||
      err.code === 'PAID_MODEL_BUDGET_EXCEEDED' ||
      err.code === 'AI_NOT_CONFIGURED' ||
      err.code === 'AI_PROVIDER_DISABLED'
    ) {
      return err.message;
    }
    if (err.status === 429 || err.code === 'RATE_LIMITED') {
      return 'The AI Tutor is busy right now. Please wait a moment and click Retry.';
    }
    if (err.status >= 500) {
      return 'The AI Tutor could not answer right now. Please click Retry in a moment.';
    }
    return err.message;
  }
  if (err instanceof Error) {
    if (/failed to fetch|networkerror|load failed/i.test(err.message)) {
      return 'Network connection interrupted while contacting AI Tutor. Please check your connection and retry.';
    }
    return err.message;
  }
  return 'AI Tutor could not answer right now. Please retry.';
}

export function AITutorPage() {
  usePageMeta(
    'VIDYA × VIGYAN AI Doubt Tutor',
    'Ask concepts, Physics numericals, Chemistry reactions, and NCERT questions with step-by-step explanations.',
  );
  const [searchParams] = useSearchParams();
  const questionInputRef = useRef<HTMLTextAreaElement | null>(null);

  const [conversations, setConversations] = useState<AIConversationDTO[]>([]);
  const [activeConv, setActiveConv] = useState<AIConversationDTO | null>(null);
  const [resources, setResources] = useState<LearningResourceDTO[]>([]);
  const [searchTerm, setSearchTerm] = useState('');

  const { lang } = useLanguage();
  const [question, setQuestion] = useState('');
  const [resourceId, setResourceId] = useState<string>(
    () => searchParams.get('resourceId') ?? '',
  );
  const [subjectTag, setSubjectTag] = useState<NeetSubjectTag>('GENERAL');
  const [questionTypeTag, setQuestionTypeTag] =
    useState<NeetDoubtQuestionType>('GENERAL');
  const [explanationLevel, setExplanationLevel] =
    useState<ExplanationLevel>('EXAM_FOCUSED');
  const [learningCategory, setLearningCategory] = useState<
    'SCHOOL' | 'COLLEGE' | 'COMPETITIVE' | 'PROFESSIONAL'
  >('COMPETITIVE');
  const [explanationStyle, setExplanationStyle] =
    useState<ExplanationStyle>('STEP_BY_STEP');
  const [preferredLanguage, setPreferredLanguage] = useState(() =>
    lang === 'hi' ? 'Hindi' : 'English',
  );
  const [uploadingImage, setUploadingImage] = useState(false);
  const [doubtImagePreview, setDoubtImagePreview] = useState<{
    name: string;
    previewUrl: string;
    resourceId: string;
  } | null>(null);

  const [loadingList, setLoadingList] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastAttempt, setLastAttempt] = useState<{
    promptText: string;
    followUpAction: TutorFollowUpAction;
    regenerate?: boolean;
  } | null>(null);

  async function loadHistory(query?: string) {
    setLoadingList(true);
    try {
      const list = await aiApi.listConversations({
        kind: 'TUTOR',
        search: query?.trim() || undefined,
      });
      setConversations(list);
    } catch (err) {
      setError(toStudentFriendlyError(err));
    } finally {
      setLoadingList(false);
    }
  }

  useEffect(() => {
    void loadHistory();
    apiRequest<LearningResourceDTO[]>('/resources?limit=30')
      .then(setResources)
      .catch(() => setResources([]));
  }, []);

  async function submitQuestion(
    promptText: string,
    followUpAction: TutorFollowUpAction = 'STANDARD',
    options?: { regenerate?: boolean },
  ) {
    const trimmed = promptText.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setError(null);
    setLastAttempt({
      promptText: trimmed,
      followUpAction,
      regenerate: options?.regenerate,
    });

    try {
      const res = await aiApi.askTutor({
        conversationId: activeConv?.id ?? null,
        question: trimmed,
        resourceId: resourceId || null,
        subjectTag,
        questionTypeTag,
        explanationLevel,
        learningCategory,
        explanationStyle,
        followUpAction,
        preferredLanguage,
        regenerate: options?.regenerate,
      });
      setActiveConv(res.conversation);
      if (followUpAction === 'STANDARD' && !options?.regenerate) {
        setQuestion('');
      }
      await loadHistory(searchTerm);
    } catch (err) {
      setError(toStudentFriendlyError(err));
    } finally {
      setSending(false);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    void submitQuestion(question, 'STANDARD');
  }

  async function handleDoubtImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    setError(null);
    const localPreviewUrl = URL.createObjectURL(file);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('title', `Doubt Image: ${file.name}`);
      formData.append('resourceType', 'IMAGE');
      const created = await uploadWithProgress<LearningResourceDTO>(
        '/resources/upload',
        formData,
        () => {},
      );
      setResourceId(created.id);
      setQuestionTypeTag('IMAGE_OCR');
      setDoubtImagePreview({
        name: file.name,
        previewUrl: localPreviewUrl,
        resourceId: created.id,
      });
      setResources((prev) => [created, ...prev]);
      if (!question.trim()) {
        setQuestion(
          preferredLanguage === 'Hindi'
            ? 'इस अपलोड किए गए प्रश्न चित्र को चरण-दर-चरण हल करें।'
            : 'Please read the uploaded question image and explain the step-by-step NEET solution.',
        );
      }
    } catch (err) {
      URL.revokeObjectURL(localPreviewUrl);
      setError(toStudentFriendlyError(err));
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleToggleSave() {
    if (!activeConv) return;
    try {
      const res = await aiApi.toggleSaveConversation(activeConv.id, !activeConv.isSaved);
      setActiveConv(res.conversation);
      await loadHistory(searchTerm);
    } catch (err) {
      setError(toStudentFriendlyError(err));
    }
  }

  async function handleBookmarkMessage(msgId: string, current: boolean) {
    try {
      await aiApi.bookmarkMessage(msgId, !current);
      if (activeConv) {
        const refreshed = await aiApi.getConversation(activeConv.id);
        setActiveConv(refreshed.conversation);
      }
    } catch (err) {
      setError(toStudentFriendlyError(err));
    }
  }

  async function handleDeleteConversation(id: string) {
    try {
      await aiApi.deleteConversation(id);
      if (activeConv?.id === id) setActiveConv(null);
      await loadHistory(searchTerm);
    } catch (err) {
      setError(toStudentFriendlyError(err));
    }
  }

  const lastUserMessage = [...(activeConv?.messages ?? [])]
    .reverse()
    .find((m) => m.role === 'USER');

  return (
    <AIWorkspaceShell
      title="VIDYA × VIGYAN NEET AI Doubt Tutor"
      subtitle="Quota-resilient doubt solving: Instant Cache for repeated questions plus automatic failover across Google Gemini, Groq, and OpenRouter."
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <aside className="lg:col-span-4 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-white">Tutor History</h2>
            <button
              type="button"
              onClick={() => {
                setActiveConv(null);
                setError(null);
              }}
              className="rounded-lg bg-[#3B82F6] px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-600 cursor-pointer"
            >
              + New Doubt
            </button>
          </div>

          <div className="relative">
            <Search className="h-3.5 w-3.5 text-[#C5D7FF] absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                void loadHistory(e.target.value);
              }}
              placeholder="Search past doubts..."
              className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/20 pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-[#C5D7FF]/50 focus:outline-none focus:border-[#3B82F6]"
            />
          </div>

          <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
            {loadingList ? (
              <p className="text-xs text-[#C5D7FF]">Loading sessions...</p>
            ) : conversations.length === 0 ? (
              <p className="text-xs text-[#C5D7FF]/80">
                No tutor sessions yet. Ask your first NEET doubt on the right.
              </p>
            ) : (
              conversations.map((conv) => (
                <div
                  key={conv.id}
                  className={`rounded-xl border p-2.5 flex items-start justify-between gap-2 ${
                    activeConv?.id === conv.id
                      ? 'border-[#3B82F6] bg-[#071B45]'
                      : 'border-[#C5D7FF]/15 bg-[#071B45]/60 hover:border-[#C5D7FF]/40'
                  }`}
                >
                  <button
                    type="button"
                    onClick={async () => {
                      const full = await aiApi.getConversation(conv.id);
                      setActiveConv(full.conversation);
                      setError(null);
                    }}
                    className="text-left flex-1 cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-white line-clamp-1">
                      {conv.title}
                    </div>
                    <div className="text-[11px] text-[#C5D7FF]/70 mt-0.5">
                      {conv.preferredLanguage} •{' '}
                      {conv.isSaved ? 'Saved' : 'Session'}
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label="Delete conversation"
                    onClick={() => void handleDeleteConversation(conv.id)}
                    className="text-[#C5D7FF]/60 hover:text-red-300 p-1 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </aside>

        <section className="lg:col-span-8 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4 sm:p-5 flex flex-col gap-4">
          {/* NEET Configuration Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-2.5 text-xs">
            <label className="space-y-1">
              <span className="text-[#C5D7FF] block">NEET Subject</span>
              <select
                value={subjectTag}
                onChange={(e) => setSubjectTag(e.target.value as NeetSubjectTag)}
                className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/20 px-2.5 py-1.5 text-white"
              >
                {NEET_SUBJECT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[#C5D7FF] block">Doubt Format</span>
              <select
                value={questionTypeTag}
                onChange={(e) =>
                  setQuestionTypeTag(e.target.value as NeetDoubtQuestionType)
                }
                className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/20 px-2.5 py-1.5 text-white"
              >
                {NEET_QUESTION_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[#C5D7FF] block">Source Material</span>
              <select
                value={resourceId}
                onChange={(e) => setResourceId(e.target.value)}
                className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/20 px-2.5 py-1.5 text-white"
              >
                <option value="">All Topics (No specific PDF)</option>
                {resources.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[#C5D7FF] block">Level</span>
              <select
                value={explanationLevel}
                onChange={(e) =>
                  setExplanationLevel(e.target.value as ExplanationLevel)
                }
                className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/20 px-2.5 py-1.5 text-white"
              >
                <option value="BEGINNER">Beginner</option>
                <option value="INTERMEDIATE">Intermediate</option>
                <option value="ADVANCED">Advanced</option>
                <option value="EXAM_FOCUSED">NEET Exam-Focused</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[#C5D7FF] block">Style</span>
              <select
                value={explanationStyle}
                onChange={(e) =>
                  setExplanationStyle(e.target.value as ExplanationStyle)
                }
                className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/20 px-2.5 py-1.5 text-white"
              >
                <option value="STEP_BY_STEP">Step-by-Step</option>
                <option value="SIMPLE">Simple</option>
                <option value="EXAM_FOCUSED">Exam-Focused</option>
                <option value="PRACTICAL">Practical</option>
                <option value="COMPARISON">Comparison</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[#C5D7FF] block">Language</span>
              <select
                aria-label="Tutor response language"
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
                className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/20 px-2.5 py-1.5 text-white"
              >
                <option value="English">English</option>
                <option value="Hindi">हिन्दी (Hindi)</option>
              </select>
            </label>
          </div>

          {resourceId && (
            <div className="rounded-xl border border-[#F98F08]/40 bg-[#071B45] px-3 py-2 text-xs text-[#C7DCFF] flex items-center justify-between gap-2">
              <span>
                Grounded Context:{' '}
                <strong className="text-[#F98F08]">
                  {resources.find((r) => r.id === resourceId)?.title ?? resourceId}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setResourceId('');
                  setDoubtImagePreview(null);
                }}
                className="text-[11px] text-[#C7DCFF] hover:text-white cursor-pointer"
              >
                Clear
              </button>
            </div>
          )}

          {activeConv && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-y border-[#C5D7FF]/15 py-2 text-xs">
              <span className="font-semibold text-white truncate">
                {activeConv.title}
              </span>
              <div className="flex items-center gap-2">
                {lastUserMessage && (
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() =>
                      void submitQuestion(lastUserMessage.content, 'STANDARD', {
                        regenerate: true,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#C5D7FF]/25 px-2.5 py-1 text-[#C5D7FF] hover:text-white cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Regenerate
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleToggleSave()}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#C5D7FF]/25 px-2.5 py-1 text-[#C5D7FF] hover:text-white cursor-pointer"
                >
                  {activeConv.isSaved ? (
                    <>
                      <BookmarkCheck className="h-3.5 w-3.5 text-[#3B82F6]" />
                      Saved
                    </>
                  ) : (
                    <>
                      <Bookmark className="h-3.5 w-3.5" />
                      Save Chat
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          <div className="flex-1 min-h-[320px] max-h-[560px] overflow-y-auto space-y-3 pr-1">
            {!activeConv || (activeConv.messages ?? []).length === 0 ? (
              <VidyaVigyanWelcomeCard
                resourceId={resourceId || undefined}
                onExplainTopicClick={() => {
                  if (!question.trim()) {
                    setQuestion("Explain Newton's Second Law.");
                    setSubjectTag('PHYSICS');
                  }
                  questionInputRef.current?.focus();
                }}
              />
            ) : (
              (activeConv.messages ?? []).map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-xl p-4 border ${
                    msg.role === 'USER'
                      ? 'bg-[#071B45] border-[#3B82F6]/40 ml-6'
                      : 'bg-[#0B2354] border-[#C5D7FF]/20 mr-4'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#3B82F6]">
                      {msg.role === 'USER' ? 'You' : 'VIDYA × VIGYAN AI Tutor'}
                    </span>
                    {msg.role === 'ASSISTANT' && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleBookmarkMessage(msg.id, msg.isBookmarked)
                        }
                        className="text-xs text-[#C5D7FF] hover:text-white cursor-pointer"
                      >
                        {msg.isBookmarked ? '★ Bookmarked' : '☆ Bookmark'}
                      </button>
                    )}
                  </div>

                  {msg.role === 'ASSISTANT' && msg.isUncertain && (
                    <div className="mb-2.5 flex items-start gap-2 rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-100">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-300" />
                      <span>
                        Verification suggested: check question data, units, or NCERT lines carefully.
                      </span>
                    </div>
                  )}

                  <div className="text-sm text-white leading-relaxed">
                    <MathText text={msg.content} />
                  </div>

                  {msg.citations && msg.citations.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {msg.citations.map((cit, i) => (
                        <span
                          key={`${cit.resourceId}-${cit.pageNumber}-${i}`}
                          className="rounded-md bg-[#071B45] border border-[#C5D7FF]/20 px-2 py-0.5 text-[11px] text-[#C5D7FF]"
                        >
                          {cit.resourceTitle} — p.{cit.pageNumber}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {activeConv && (
            <div className="flex flex-wrap gap-2">
              {FOLLOW_UP_ACTIONS.map((item) => (
                <button
                  key={item.action}
                  type="button"
                  disabled={sending}
                  onClick={() =>
                    void submitQuestion(
                      `Follow-up (${item.label}): please clarify the previous answer.`,
                      item.action,
                    )
                  }
                  className="rounded-lg border border-[#3B82F6]/40 bg-[#071B45] px-2.5 py-1 text-xs text-[#C5D7FF] hover:bg-[#3B82F6] hover:text-white transition cursor-pointer disabled:opacity-50"
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-400/40 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-100 flex flex-wrap items-center justify-between gap-2"
            >
              <span className="flex-1 min-w-[200px]">{error}</span>
              <div className="flex items-center gap-2 shrink-0">
                {lastAttempt && (
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() =>
                      void submitQuestion(
                        lastAttempt.promptText,
                        lastAttempt.followUpAction,
                        { regenerate: lastAttempt.regenerate },
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-white/25 bg-white/10 px-2.5 py-1 font-semibold text-white hover:bg-white/20 cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Retry
                  </button>
                )}
              </div>
            </div>
          )}

          {doubtImagePreview && (
            <div className="flex items-center gap-3 rounded-xl border border-[#3B82F6]/40 bg-[#071B45] p-2.5 text-xs">
              <img
                src={doubtImagePreview.previewUrl}
                alt={doubtImagePreview.name}
                className="h-12 w-12 rounded-lg object-cover border border-white/20"
              />
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-white truncate">
                  Uploaded Question Image: {doubtImagePreview.name}
                </div>
                <div className="text-[11px] text-[#C7DCFF]">
                  OCR-extracted text attached as active NEET Tutor context.
                </div>
              </div>
              <button
                type="button"
                aria-label="Remove uploaded doubt image"
                onClick={() => {
                  setDoubtImagePreview(null);
                  setResourceId('');
                }}
                className="rounded-lg p-1 text-[#C7DCFF] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <form onSubmit={handleFormSubmit} className="flex flex-wrap sm:flex-nowrap gap-2">
            <label
              title="Upload a question photo (PNG, JPG, WEBP) for OCR doubt solving"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#C5D7FF]/25 bg-[#071B45] px-3 py-2 text-xs font-semibold text-[#C5D7FF] hover:border-[#F98F08] hover:text-white cursor-pointer shrink-0"
            >
              {uploadingImage ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#F98F08]" />
              ) : (
                <ImagePlus className="h-4 w-4 text-[#F98F08]" />
              )}
              <span className="hidden sm:inline">
                {uploadingImage ? 'Uploading...' : 'Upload Image'}
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => void handleDoubtImageUpload(e)}
                className="hidden"
              />
            </label>
            <textarea
              ref={questionInputRef}
              rows={2}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a doubt (NEET Physics numerical, Chemistry mechanism, Biology NCERT, or upload a photo)..."
              className="flex-1 rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3.5 py-2 text-sm text-white placeholder:text-[#C5D7FF]/50 focus:outline-none focus:border-[#3B82F6]"
            />
            <button
              type="submit"
              disabled={sending || !question.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-50 cursor-pointer"
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Ask
            </button>
          </form>
        </section>
      </div>
    </AIWorkspaceShell>
  );
}
