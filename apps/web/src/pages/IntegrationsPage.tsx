import {
  BRAND_IDENTITY,
  type LearningIntegrationCardDTO,
  type PWConnectorStatusDTO,
} from '@universal-ai-learning/shared';
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Layers,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Youtube,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogoPlaceholder } from '../components/BrandLogoPlaceholder';
import { usePageMeta } from '../hooks/usePageMeta';
import { apiRequest } from '../lib/apiClient';

export function IntegrationsPage() {
  usePageMeta(
    'Learning Integrations',
    'Connect external study platforms cleanly with verified URLs and authorised study materials.',
  );

  const [cards, setCards] = useState<LearningIntegrationCardDTO[]>([]);
  const [pwStatus, setPwStatus] = useState<PWConnectorStatusDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [showApiDetails, setShowApiDetails] = useState(false);

  useEffect(() => {
    Promise.all([
      apiRequest<LearningIntegrationCardDTO[]>('/integrations'),
      apiRequest<PWConnectorStatusDTO>('/integrations/pw/connector-status'),
    ])
      .then(([list, status]) => {
        setCards(list);
        setPwStatus(status);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const pwCard = cards.find((c) => c.code === 'PHYSICS_WALLAH');

  return (
    <div className="min-h-screen bg-[#071B45] text-white">
      <header className="border-b border-[#C5D7FF]/15 bg-[#071B45]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-3.5 flex items-center justify-between">
          <Link to="/dashboard" className="flex items-center gap-3">
            <BrandLogoPlaceholder size="sm" />
            <div>
              <div className="text-sm font-bold">{BRAND_IDENTITY.productName}</div>
              <div className="text-[10px] tracking-[0.18em] text-[#C5D7FF]">
                LEARNING INTEGRATIONS
              </div>
            </div>
          </Link>
          <div className="flex items-center gap-3">
            <Link
              to="/resources"
              className="text-sm text-[#C5D7FF] hover:text-white"
            >
              My Learning Library
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#102C5C] border border-[#C5D7FF]/25 px-3 py-1.5 text-sm text-white hover:border-[#3B82F6]"
            >
              <ArrowLeft className="h-4 w-4 text-[#3B82F6]" />
              Dashboard
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-8 space-y-6">
        <section className="rounded-2xl bg-gradient-to-r from-[#102C5C] via-[#102C5C] to-[#1E3A8A] border border-orange-400/35 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-orange-500/20 border border-orange-400/40 px-3 py-1 text-xs font-bold text-orange-200">
              <Sparkles className="h-3.5 w-3.5 text-orange-400" />
              Compliant Study Platform Connectors
            </div>
            <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold">
              Learning Integrations Hub
            </h1>
            <p className="mt-1.5 text-sm text-[#C5D7FF] max-w-2xl">
              Connect your Physics Wallah (PW) batches and YouTube / educational lectures
              without ever sharing passwords, OTPs, cookies, or bypassing platform access.
            </p>
          </div>
          <Link
            to="/integrations/pw"
            className="inline-flex items-center gap-2 rounded-xl bg-orange-500 hover:bg-orange-600 px-5 py-3 text-sm font-bold text-white shadow-lg transition shrink-0 self-start md:self-center"
          >
            <Layers className="h-4 w-4" />
            My Connected Batches
            <ArrowRight className="h-4 w-4" />
          </Link>
        </section>

        {loading ? (
          <div className="rounded-2xl bg-[#102C5C] p-10 flex items-center justify-center gap-2 text-sm text-[#C5D7FF]">
            <Loader2 className="h-5 w-5 animate-spin text-orange-400" />
            Loading platform integrations...
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Dedicated Physics Wallah Card */}
            <article className="rounded-2xl bg-[#102C5C] border-2 border-orange-400/50 p-6 flex flex-col justify-between gap-5 shadow-xl">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="inline-flex items-center gap-2">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-blue-600 font-black text-white text-sm">
                        PW
                      </span>
                      <div>
                        <h2 className="text-xl font-extrabold text-white">
                          Physics Wallah (PW)
                        </h2>
                        <div className="text-xs text-orange-200 font-semibold">
                          Paid Batch Organisation &amp; Authorised Notes AI
                        </div>
                      </div>
                    </div>
                  </div>
                  <span className="rounded-full bg-orange-500/20 border border-orange-400/40 px-3 py-1 text-[11px] font-bold text-orange-200">
                    {pwCard?.connectedBatchesCount ?? 0} Connected
                  </span>
                </div>

                <p className="text-sm text-[#C5D7FF] leading-relaxed">
                  {pwCard?.description ??
                    'Organise enrolled PW batches, subjects, chapters, lecture URLs, DPP references, tests, and authorised PDF notes connected to VIDYA × VIGYAN AI.'}
                </p>

                <div className="rounded-xl bg-[#071B45] border border-[#3B82F6]/30 p-3.5 space-y-1.5 text-xs">
                  <div className="flex items-center gap-2 font-bold text-orange-300">
                    <ShieldAlert className="h-4 w-4 text-orange-400" />
                    Direct Official PW API Sync: Disabled (No Public API)
                  </div>
                  <p className="text-[#C5D7FF]">
                    PW does not publish an official third-party developer API. URL
                    linking, manual batch structure, and authorised file imports (PW
                    PDFs, DPP PDFs, personal notes &amp; transcripts) are fully active.
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {[
                    'Batch URL Validation',
                    'Subjects & Chapters',
                    'DPP Library',
                    'Authorised PDF Import',
                    'AI Notes & Quizzes',
                  ].map((tag) => (
                    <span
                      key={tag}
                      className="rounded-lg bg-[#071B45] border border-[#C5D7FF]/20 px-2.5 py-1 text-[#C5D7FF]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-[#C5D7FF]/15">
                <div className="flex flex-wrap gap-2.5">
                  <Link
                    to="/integrations/pw"
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-blue-600 hover:opacity-95 px-4 py-2.5 text-sm font-bold text-white"
                  >
                    Connect Physics Wallah
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <a
                    href="https://www.pw.live"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#071B45] border border-orange-400/40 px-4 py-2.5 text-xs font-semibold text-orange-200 hover:text-white"
                  >
                    Open in Physics Wallah
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setShowApiDetails((v) => !v)}
                    className="rounded-xl border border-[#C5D7FF]/25 px-3 py-2 text-xs text-[#C5D7FF] hover:text-white cursor-pointer"
                  >
                    {showApiDetails ? 'Hide Connector Spec' : 'Official API Requirements'}
                  </button>
                </div>

                {showApiDetails && pwStatus && (
                  <div className="rounded-xl bg-[#071B45] border border-[#3B82F6]/30 p-4 text-xs space-y-2">
                    <div className="font-bold text-white flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4 text-[#3B82F6]" />
                      Requirements for Future Official PW Partner Sync
                    </div>
                    <ul className="list-disc pl-4 space-y-1 text-[#C5D7FF]">
                      {pwStatus.requirementsForOfficialAccess.map((req) => (
                        <li key={req}>{req}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </article>

            {/* YouTube & Coaching Lecture Importer Card */}
            <article className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/25 p-6 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#071B45] border border-[#3B82F6]/40 text-[#3B82F6]">
                    <Youtube className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="text-xl font-extrabold text-white">
                      YouTube &amp; Public Lecture Importer
                    </h2>
                    <div className="text-xs text-[#3B82F6] font-semibold">
                      Videos, Shorts, Playlists &amp; Educational Web Links
                    </div>
                  </div>
                </div>
                <p className="text-sm text-[#C5D7FF] leading-relaxed">
                  Import public YouTube lectures, Shorts, and playlists cleanly, retrieve
                  available public caption tracks, or upload transcripts/PDFs to generate
                  notes, mind maps, flashcards, MCQs, and Assertion-Reason quizzes.
                </p>
              </div>
              <div className="pt-2 border-t border-[#C5D7FF]/15 flex gap-3">
                <Link
                  to="/resources"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#3B82F6] hover:bg-blue-600 px-4 py-2.5 text-sm font-bold text-white"
                >
                  Open Learning Library &amp; Importer
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </article>
          </div>
        )}
      </main>
    </div>
  );
}
