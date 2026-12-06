import type {
  AIConversationDTO,
  LearningResourceDTO,
} from '@universal-ai-learning/shared';
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Bot,
  History,
  ImagePlus,
  Loader2,
  RefreshCw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { aiApi } from '../../lib/aiApi';
import { ApiClientError, uploadWithProgress } from '../../lib/apiClient';
import { MathText } from '../MathText';

interface DashboardTutorWidgetProps {
  isBackendOnline?: boolean;
}

export function DashboardTutorWidget({
  isBackendOnline = true,
}: DashboardTutorWidgetProps) {
  const { lang } = useLanguage();
  const [answerLang, setAnswerLang] = useState<'English' | 'Hindi'>(
    lang === 'hi' ? 'Hindi' : 'English',
  );
  const [question, setQuestion] = useState('');
  const [attachedImage, setAttachedImage] = useState<{
    resourceId: string;
    name: string;
  } | null>(null);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<AIConversationDTO[]>([]);
  const [activeConv, setActiveConv] = useState<AIConversationDTO | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setAnswerLang(lang === 'hi' ? 'Hindi' : 'English');
  }, [lang]);

  async function loadRecentHistory() {
    try {
      const list = await aiApi.listConversations({ kind: 'TUTOR' });
      setHistory(list.slice(0, 5));
      if (!activeConv && list.length > 0 && list[0]) {
        const detail = await aiApi.getConversation(list[0].id).catch(() => null);
        if (detail?.conversation) setActiveConv(detail.conversation);
      }
    } catch {
      // Keep quiet on initial empty state or offline startup
    }
  }

  useEffect(() => {
    void loadRecentHistory();
  }, []);

  async function handleImageSelected(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('title', `Dashboard Doubt Image: ${file.name}`);
      formData.append('resourceType', 'IMAGE');
      const created = await uploadWithProgress<LearningResourceDTO>(
        '/resources/upload',
        formData,
        () => {},
      );
      setAttachedImage({ resourceId: created.id, name: file.name });
      if (!question.trim()) {
        setQuestion(
          answerLang === 'Hindi'
            ? 'इस प्रश्न चित्र को चरण-दर-चरण हल करके समझाएं।'
            : 'Read this question image and provide a clear step-by-step solution with concepts.',
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to upload doubt image right now.',
      );
    } finally {
      setUploadingImg(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function submitDoubt(promptText: string) {
    const trimmed = promptText.trim();
    if (!trimmed || asking) return;
    setAsking(true);
    setError(null);
    try {
      const res = await aiApi.askTutor({
        conversationId: activeConv?.id ?? null,
        question: trimmed,
        resourceId: attachedImage?.resourceId ?? null,
        questionTypeTag: attachedImage ? 'IMAGE_OCR' : 'GENERAL',
        preferredLanguage: answerLang,
        explanationStyle: 'STEP_BY_STEP',
      });
      setActiveConv(res.conversation);
      setQuestion('');
      setAttachedImage(null);
      await loadRecentHistory();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'AI Tutor could not answer right now. Please retry.',
        );
      }
    } finally {
      setAsking(false);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    void submitDoubt(question);
  }

  async function handleSelectHistory(convId: string) {
    try {
      const res = await aiApi.getConversation(convId);
      setActiveConv(res.conversation);
      setError(null);
    } catch {
      setError('Unable to load previous doubt session.');
    }
  }

  async function handleToggleSaveConv() {
    if (!activeConv) return;
    try {
      const res = await aiApi.toggleSaveConversation(activeConv.id, !activeConv.isSaved);
      setActiveConv(res.conversation);
      await loadRecentHistory();
    } catch {
      setError('Unable to save doubt answer.');
    }
  }

  async function handleBookmarkMessage(msgId: string, current: boolean) {
    try {
      await aiApi.bookmarkMessage(msgId, !current);
      if (activeConv) {
        const refreshed = await aiApi.getConversation(activeConv.id);
        setActiveConv(refreshed.conversation);
      }
    } catch {
      setError('Unable to bookmark message.');
    }
  }

  const latestAssistantMsg = [...(activeConv?.messages ?? [])]
    .reverse()
    .find((m) => m.role === 'ASSISTANT');

  const latestUserMsg = [...(activeConv?.messages ?? [])]
    .reverse()
    .find((m) => m.role === 'USER');

  return (
    <section
      aria-label="AI Doubt Tutor Section"
      className="h-full rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-sm overflow-hidden flex flex-col justify-between transition hover:shadow-md"
    >
      <div>
        {/* Card Header */}
        <div className="bg-[#082B63] px-5 py-4 text-[#FFFFFF] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF9418] text-[#061D43]">
              <Bot className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold leading-tight">
                {lang === 'hi' ? 'AI डाउट ट्यूटर' : 'AI Doubt Tutor'}
              </h2>
              <p className="text-[11px] text-[#C7DCFF]">
                {lang === 'hi'
                  ? 'चरण-दर-चरण हल, सूत्र और NCERT व्याख्या'
                  : 'Step-by-step solutions, concepts & bilingual support'}
              </p>
            </div>
          </div>

          <Link
            to="/ai/tutor"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#061D43] border border-white/20 px-3 py-2 text-xs font-bold text-white hover:bg-[#FF9418] hover:text-[#061D43] hover:border-[#FF9418] transition"
          >
            Full Tutor
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="p-5 space-y-4">
          {/* Ask Doubt Form */}
          <form onSubmit={handleFormSubmit} className="space-y-3">
            <div className="rounded-xl border border-slate-200 bg-[#F3F6FB] p-3 focus-within:border-[#FF9418] transition">
              <textarea
                rows={2}
                aria-label="Ask your doubt"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={
                  lang === 'hi'
                    ? 'अपने लेक्चर, नोट्स या किसी भी विषय का संदेह पूछें...'
                    : 'Ask your doubt from your lecture, notes or any topic'
                }
                className="w-full resize-none bg-transparent text-xs sm:text-sm text-[#082B63] placeholder-slate-400 focus:outline-none"
              />

              {attachedImage && (
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#082B63]/10 px-2.5 py-1 text-[11px] font-semibold text-[#082B63]">
                  <ImagePlus className="h-3.5 w-3.5 text-[#FF9418]" />
                  <span className="max-w-[200px] truncate">{attachedImage.name}</span>
                  <button
                    type="button"
                    aria-label="Remove attached image"
                    onClick={() => setAttachedImage(null)}
                    className="text-slate-500 hover:text-rose-600 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleImageSelected(e)}
                  />
                  <button
                    type="button"
                    disabled={uploadingImg}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#082B63] hover:border-[#FF9418] disabled:opacity-60 transition cursor-pointer"
                  >
                    {uploadingImg ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FF9418]" />
                    ) : (
                      <ImagePlus className="h-3.5 w-3.5 text-[#FF9418]" />
                    )}
                    {uploadingImg ? 'Uploading...' : 'Image'}
                  </button>

                  <div
                    role="group"
                    aria-label="Doubt answer language"
                    className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 text-[11px] font-bold"
                  >
                    <button
                      type="button"
                      onClick={() => setAnswerLang('English')}
                      className={`rounded-md px-2 py-1 transition cursor-pointer ${
                        answerLang === 'English'
                          ? 'bg-[#082B63] text-white'
                          : 'text-[#082B63]'
                      }`}
                    >
                      EN
                    </button>
                    <button
                      type="button"
                      onClick={() => setAnswerLang('Hindi')}
                      className={`rounded-md px-2 py-1 transition cursor-pointer ${
                        answerLang === 'Hindi'
                          ? 'bg-[#082B63] text-white'
                          : 'text-[#082B63]'
                      }`}
                    >
                      हिन्दी
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!question.trim() || asking || !isBackendOnline}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF9418] px-4 py-1.5 text-xs font-extrabold text-[#061D43] hover:opacity-95 disabled:opacity-50 transition cursor-pointer shadow-xs"
                >
                  {asking ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  {asking ? 'Solving...' : 'Ask AI'}
                </button>
              </div>
            </div>
          </form>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                <span>{error}</span>
              </div>
              {question.trim() && (
                <button
                  type="button"
                  onClick={() => void submitDoubt(question)}
                  className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-white border border-rose-300 px-2 py-1 font-bold text-rose-800 hover:bg-rose-100 cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  Retry
                </button>
              )}
            </div>
          )}

          {/* Step-by-Step Solution Box */}
          {latestAssistantMsg ? (
            <div className="rounded-xl border border-slate-200 bg-[#F3F6FB] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#22B573]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#22B573]">
                    <Sparkles className="h-3 w-3" />
                    Step-by-Step Answer
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      void handleBookmarkMessage(
                        latestAssistantMsg.id,
                        latestAssistantMsg.isBookmarked,
                      )
                    }
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
                      latestAssistantMsg.isBookmarked
                        ? 'border-[#FF9418] bg-[#FFF7ED] text-[#082B63]'
                        : 'border-slate-300 bg-white text-slate-600 hover:border-[#082B63]'
                    }`}
                  >
                    {latestAssistantMsg.isBookmarked ? (
                      <BookmarkCheck className="h-3.5 w-3.5 text-[#FF9418]" />
                    ) : (
                      <Bookmark className="h-3.5 w-3.5" />
                    )}
                    {latestAssistantMsg.isBookmarked ? 'Bookmarked' : 'Bookmark'}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleToggleSaveConv()}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
                      activeConv?.isSaved
                        ? 'border-[#22B573] bg-[#22B573] text-white'
                        : 'border-slate-300 bg-white text-[#082B63] hover:border-[#22B573]'
                    }`}
                  >
                    {activeConv?.isSaved ? 'Saved' : 'Save'}
                  </button>
                </div>
              </div>

              {latestUserMsg && (
                <div className="text-xs font-bold text-[#082B63] border-b border-slate-200 pb-1.5">
                  Q: {latestUserMsg.content}
                </div>
              )}

              <div className="max-h-48 overflow-y-auto pr-1 text-xs leading-relaxed text-[#082B63]">
                <MathText text={latestAssistantMsg.content} />
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 bg-[#F3F6FB]/70 p-4 text-xs text-slate-600">
              {lang === 'hi'
                ? 'भौतिकी के न्यूमेरिकल, रसायन अभिक्रियाएं या जीवविज्ञान NCERT प्रश्न पूछें — चरण-दर-चरण हल और उदाहरण तुरंत मिलें।'
                : 'Ask a Physics numerical, Chemistry mechanism, or Biology NCERT question to view step-by-step explanations with examples.'}
            </div>
          )}

          {/* Previous Doubt History */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-[#082B63]">
              <span className="inline-flex items-center gap-1.5">
                <History className="h-3.5 w-3.5 text-[#FF9418]" />
                {lang === 'hi' ? 'पिछले प्रश्न' : 'Previous Doubt History'}
              </span>
              <Link to="/ai/tutor" className="text-[11px] text-[#082B63] hover:text-[#FF9418]">
                View All ({history.length}) →
              </Link>
            </div>
            {history.length === 0 ? (
              <div className="text-[11px] text-slate-500">
                No previous doubts recorded yet.
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {history.slice(0, 4).map((conv) => (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => void handleSelectHistory(conv.id)}
                    className={`max-w-[220px] truncate rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition cursor-pointer ${
                      activeConv?.id === conv.id
                        ? 'border-[#082B63] bg-[#082B63] text-white'
                        : 'border-slate-200 bg-[#F3F6FB] text-[#082B63] hover:border-[#FF9418]'
                    }`}
                  >
                    {conv.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
