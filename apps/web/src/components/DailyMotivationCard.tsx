import type { DailyMotivationQuoteDTO } from '@universal-ai-learning/shared';
import { Bookmark, BookmarkCheck, RefreshCw, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { engagementApi } from '../lib/engagementApi';

export function DailyMotivationCard() {
  const { lang, t } = useLanguage();
  const [quoteLang, setQuoteLang] = useState<'en' | 'hi'>(lang);
  const [quote, setQuote] = useState<DailyMotivationQuoteDTO | null>(null);
  const [savedList, setSavedList] = useState<DailyMotivationQuoteDTO[]>([]);
  const [showSaved, setShowSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setQuoteLang(lang);
  }, [lang]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      engagementApi.getDailyQuote(),
      engagementApi.listSavedQuotes().catch(() => []),
    ])
      .then(([daily, saved]) => {
        if (!active) return;
        setQuote(daily);
        setSavedList(saved);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load daily quote.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleRefresh() {
    setRefreshing(true);
    setError(null);
    try {
      const next = await engagementApi.refreshDailyQuote();
      setQuote(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to refresh quote.');
    } finally {
      setRefreshing(false);
    }
  }

  async function handleToggleSave() {
    if (!quote) return;
    setSaving(true);
    try {
      const updated = await engagementApi.toggleSaveDailyQuote(quote.id, !quote.isSaved);
      setQuote(updated);
      const saved = await engagementApi.listSavedQuotes().catch(() => []);
      setSavedList(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save quote.');
    } finally {
      setSaving(false);
    }
  }

  const verifiedHistoricalAuthor =
    quote &&
    !quote.isAiGenerated &&
    quote.authorOrSource &&
    !quote.authorOrSource.toUpperCase().includes('VIDYA')
      ? quote.authorOrSource
      : null;

  return (
    <section
      aria-label="Daily AI Motivation Card"
      className="h-full rounded-2xl border border-[#FF9418]/30 bg-[#FFFFFF] p-5 sm:p-6 text-[#082B63] shadow-sm flex flex-col justify-between gap-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF9418]/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#082B63]">
              <Sparkles className="h-3.5 w-3.5 text-[#FF9418]" />
              {t('dailyMotivationTitle')}
            </span>
            {quote && (
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  quote.isAiGenerated
                    ? 'bg-[#22B573]/15 text-[#22B573]'
                    : 'bg-[#082B63]/10 text-[#082B63]'
                }`}
              >
                {quote.isAiGenerated ? 'AI Powered' : 'Daily Insight'}
              </span>
            )}
          </div>
          {quote && (
            <div className="text-[11px] font-medium text-slate-500">
              {quote.dateKey} • VIDYA × VIGYAN
            </div>
          )}
        </div>

        {/* Quote Hindi / English Switch + Educational Illustration */}
        <div className="flex items-center gap-2 shrink-0">
          <div
            aria-hidden="true"
            className="hidden sm:flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF7ED] border border-[#FF9418]/25 text-[#FF9418]"
          >
            <svg viewBox="0 0 36 36" className="h-6 w-6" fill="none">
              <circle cx="18" cy="18" r="15" stroke="#FF9418" strokeWidth="1.75" strokeDasharray="3 2" />
              <path d="M11 23V13.5C11 12.67 11.67 12 12.5 12H18V23H12.5C11.67 23 11 23 11 23Z" fill="#082B63" fillOpacity="0.14" stroke="#082B63" strokeWidth="1.6" />
              <path d="M25 23V13.5C25 12.67 24.33 12 23.5 12H18V23H23.5C24.33 23 25 23 25 23Z" fill="#22B573" fillOpacity="0.16" stroke="#082B63" strokeWidth="1.6" />
              <circle cx="18" cy="8.5" r="2" fill="#FF9418" />
            </svg>
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 bg-[#F3F6FB] p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setQuoteLang('en')}
              className={`rounded-lg px-2.5 py-1 transition cursor-pointer ${
                quoteLang === 'en'
                  ? 'bg-[#082B63] text-white'
                  : 'text-[#082B63] hover:bg-white'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setQuoteLang('hi')}
              className={`rounded-lg px-2.5 py-1 transition cursor-pointer ${
                quoteLang === 'hi'
                  ? 'bg-[#082B63] text-white'
                  : 'text-[#082B63] hover:bg-white'
              }`}
            >
              हिन्दी
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="py-4 text-xs font-medium text-slate-500">
          {quoteLang === 'hi'
            ? 'आज का प्रेरणादायक विचार तैयार हो रहा है...'
            : 'Loading today’s motivation...'}
        </div>
      ) : error ? (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800">
          {error}
        </div>
      ) : quote ? (
        <blockquote className="rounded-xl border border-[#FF9418]/20 bg-[#FFFBF5] px-4 py-3.5 space-y-1.5">
          <p className="text-sm sm:text-base font-bold leading-relaxed text-[#082B63]">
            “{quoteLang === 'hi' ? quote.quoteHi : quote.quoteEn}”
          </p>
          {verifiedHistoricalAuthor && (
            <footer className="text-xs font-semibold text-slate-600">
              — {verifiedHistoricalAuthor}
            </footer>
          )}
        </blockquote>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={refreshing || loading}
            onClick={() => void handleRefresh()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#082B63] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#061D43] disabled:opacity-60 transition cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {t('refreshQuote')}
          </button>
          <button
            type="button"
            disabled={saving || !quote}
            onClick={() => void handleToggleSave()}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              quote?.isSaved
                ? 'border-[#22B573] bg-[#22B573] text-white'
                : 'border-slate-200 bg-[#F3F6FB] text-[#082B63] hover:border-[#FF9418]'
            }`}
          >
            {quote?.isSaved ? (
              <BookmarkCheck className="h-3.5 w-3.5" />
            ) : (
              <Bookmark className="h-3.5 w-3.5 text-[#FF9418]" />
            )}
            {quote?.isSaved ? t('savedQuote') : t('saveQuote')}
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowSaved((prev) => !prev)}
          className="text-[11px] font-bold text-[#082B63] hover:text-[#FF9418] cursor-pointer"
        >
          {quoteLang === 'hi'
            ? `सहेजे गए (${savedList.length})`
            : `Saved Quotes (${savedList.length})`}
        </button>
      </div>

      {showSaved && (
        <div className="rounded-xl border border-slate-200 bg-[#F3F6FB] p-3 space-y-2 max-h-40 overflow-y-auto">
          {savedList.length === 0 ? (
            <div className="text-xs text-slate-600">
              {quoteLang === 'hi'
                ? 'अभी कोई विचार सहेजा नहीं गया है।'
                : 'No quotes saved yet.'}
            </div>
          ) : (
            savedList.map((item) => (
              <div
                key={item.id}
                className="rounded-lg bg-white px-3 py-2 text-xs text-[#082B63] border border-slate-200"
              >
                <div>{quoteLang === 'hi' ? item.quoteHi : item.quoteEn}</div>
                <div className="mt-0.5 text-[10px] font-medium text-slate-500">
                  {item.dateKey}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}
