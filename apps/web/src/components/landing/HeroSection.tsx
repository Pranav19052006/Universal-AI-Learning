import { BRAND_IDENTITY } from '@universal-ai-learning/shared';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  FileText,
  HelpCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogoPlaceholder } from '../BrandLogoPlaceholder';

export function HeroSection() {
  const primaryCtaPath = '/dashboard';
  const primaryCtaLabel = 'Open Main Dashboard';

  return (
    <section className="relative overflow-hidden bg-[#071B45] pt-14 pb-20 lg:pt-20 lg:pb-24">
      {/* Subtle futuristic background glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 right-0 h-[32rem] w-[32rem] rounded-full bg-[#3B82F6]/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 -left-32 h-80 w-80 rounded-full bg-[#102C5C] blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        {/* Copy Column */}
        <div className="lg:col-span-6 space-y-6">
          <div className="inline-flex items-center gap-3 rounded-2xl border border-[#C5D7FF]/25 bg-[#102C5C]/80 px-3.5 py-2">
            <BrandLogoPlaceholder size="md" />
            <div>
              <div className="text-sm font-extrabold tracking-wide text-white">
                {BRAND_IDENTITY.brandMarkTitle}
              </div>
              <div className="text-xs font-medium text-[#C5D7FF]">
                {BRAND_IDENTITY.poweredByProduct}
              </div>
            </div>
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.12]">
            {BRAND_IDENTITY.productName}
          </h1>

          <p className="text-lg sm:text-xl font-semibold text-[#C5D7FF]">
            One Platform. Every Learner. Unlimited Possibilities.
          </p>

          <p className="text-base text-[#C5D7FF]/90 leading-relaxed max-w-xl">
            An AI-powered learning ecosystem designed for school students, college
            learners, competitive exam aspirants and professionals.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <Link
              to={primaryCtaPath}
              className="inline-flex items-center gap-2 rounded-xl bg-[#3B82F6] px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-500/30 hover:bg-blue-600 transition"
            >
              <span>{primaryCtaLabel}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#features"
              className="inline-flex items-center gap-2 rounded-xl border border-[#C5D7FF]/30 bg-[#102C5C]/60 px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#102C5C] transition"
            >
              Explore Features
            </a>
          </div>
        </div>

        {/* Subtle Animated Educational Preview Cards */}
        <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <article className="rounded-2xl border border-[#C5D7FF]/20 bg-[#102C5C]/90 p-5 shadow-xl animate-float-slow">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C5D7FF]">
                <FileText className="h-4 w-4 text-[#3B82F6]" />
                AI Notes Preview
              </span>
              <span className="rounded-full bg-[#3B82F6]/20 px-2 py-0.5 text-[10px] font-semibold text-[#C5D7FF]">
                Concept Brief
              </span>
            </div>
            <h2 className="mt-3 text-sm font-bold text-white">
              Electromagnetic Induction — Key Laws
            </h2>
            <p className="mt-1.5 text-xs text-[#C5D7FF]/85 leading-relaxed">
              Faraday&apos;s Law links induced EMF to rate of magnetic flux change;
              Lenz&apos;s Law determines opposing polarity.
            </p>
          </article>

          <article
            className="rounded-2xl border border-[#C5D7FF]/20 bg-[#102C5C]/90 p-5 shadow-xl animate-float-slow"
            style={{ animationDelay: '0.7s' }}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C5D7FF]">
                <HelpCircle className="h-4 w-4 text-[#3B82F6]" />
                Q&amp;A Preview
              </span>
              <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                Configurable +4 / -1
              </span>
            </div>
            <p className="mt-3 text-xs font-medium text-white">
              Which algorithm guarantees shortest paths with non-negative weights?
            </p>
            <div className="mt-2.5 space-y-1.5 text-[11px] text-[#C5D7FF]">
              <div className="rounded-lg bg-[#071B45] px-2.5 py-1.5 border border-[#3B82F6]/60 text-white">
                ✓ Dijkstra&apos;s Algorithm
              </div>
              <div className="rounded-lg bg-[#071B45]/60 px-2.5 py-1.5">
                Depth-First Search
              </div>
            </div>
          </article>

          <article
            className="rounded-2xl border border-[#C5D7FF]/20 bg-[#102C5C]/90 p-5 shadow-xl animate-float-slow"
            style={{ animationDelay: '1.1s' }}
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#C5D7FF]">
              <BarChart3 className="h-4 w-4 text-[#3B82F6]" />
              Progress &amp; Mastery Chart
            </div>
            <div className="mt-4 flex items-end gap-2 h-16" aria-hidden="true">
              <div className="w-1/5 rounded-t bg-[#3B82F6]/40 h-6" />
              <div className="w-1/5 rounded-t bg-[#3B82F6]/60 h-10" />
              <div className="w-1/5 rounded-t bg-[#3B82F6]/75 h-8" />
              <div className="w-1/5 rounded-t bg-[#3B82F6] h-13" />
              <div className="w-1/5 rounded-t bg-[#C5D7FF] h-16" />
            </div>
            <p className="mt-2 text-[11px] text-[#C5D7FF]/85">
              Topic accuracy &amp; spaced-revision readiness tracking
            </p>
          </article>

          <article
            className="rounded-2xl border border-[#C5D7FF]/20 bg-[#102C5C]/90 p-5 shadow-xl animate-float-slow"
            style={{ animationDelay: '1.5s' }}
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#C5D7FF]">
              <BookOpen className="h-4 w-4 text-[#3B82F6]" />
              Learning Resources
            </div>
            <h2 className="mt-3 text-sm font-bold text-white">
              Structured Syllabuses &amp; Notes
            </h2>
            <p className="mt-1.5 text-xs text-[#C5D7FF]/85 leading-relaxed">
              Organised chapters, authorised PDF study packs, PYQ banks, and daily
              practice sets across tracks.
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}
