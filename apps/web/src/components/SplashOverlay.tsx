import { BRAND_IDENTITY } from '@universal-ai-learning/shared';
import { useEffect, useState } from 'react';
import { BrandLogoPlaceholder } from './BrandLogoPlaceholder';

interface SplashOverlayProps {
  onComplete: () => void;
}

const PARTICLES = [
  { top: '16%', left: '14%', size: 6, delay: '0s' },
  { top: '24%', left: '82%', size: 8, delay: '0.4s' },
  { top: '68%', left: '18%', size: 5, delay: '0.8s' },
  { top: '74%', left: '78%', size: 7, delay: '0.2s' },
  { top: '42%', left: '10%', size: 4, delay: '1.1s' },
  { top: '38%', left: '88%', size: 5, delay: '0.6s' },
];

export function SplashOverlay({ onComplete }: SplashOverlayProps) {
  const [step, setStep] = useState(1);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (reduced) {
      setStep(6);
      const quickTimer = window.setTimeout(onComplete, 900);
      return () => window.clearTimeout(quickTimer);
    }

    const timers = [
      window.setTimeout(() => setStep(2), 200),
      window.setTimeout(() => setStep(3), 550),
      window.setTimeout(() => setStep(4), 1000),
      window.setTimeout(() => setStep(5), 1400),
      window.setTimeout(() => setStep(6), 1950),
      window.setTimeout(onComplete, 2900),
    ];

    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, [onComplete]);

  return (
    <div
      role="dialog"
      aria-label="UNIVERSAL AI LEARNING animated introduction"
      className="fixed inset-0 z-50 bg-[#071B45] flex flex-col items-center justify-center px-6 overflow-hidden"
    >
      {/* Subtle animated light waves & particles */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${
          step >= 2 ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 h-96 w-[44rem] rounded-full bg-[#3B82F6]/15 blur-3xl" />
        <div className="absolute -bottom-32 left-1/2 -translate-x-1/2 h-80 w-[36rem] rounded-full bg-[#102C5C]/80 blur-3xl" />
        {PARTICLES.map((p, idx) => (
          <span
            key={idx}
            style={{
              top: p.top,
              left: p.left,
              width: p.size,
              height: p.size,
              animationDelay: p.delay,
            }}
            className="absolute rounded-full bg-[#C5D7FF]/40 animate-float-slow"
          />
        ))}
      </div>

      <div className="relative z-10 flex flex-col items-center text-center max-w-lg">
        {/* Step 3: Official VIDYA × VIGYAN Logo */}
        <div
          className={`transition-all duration-700 ${
            step >= 3 ? 'opacity-100 scale-100' : 'opacity-0 scale-90'
          } ${step >= 6 ? 'animate-pulse-glow rounded-2xl' : ''}`}
        >
          <BrandLogoPlaceholder size="lg" />
        </div>

        {/* Step 4: VIDYA × VIGYAN */}
        <p
          className={`mt-5 text-2xl sm:text-4xl font-extrabold tracking-wider text-white transition-all duration-700 ${
            step >= 4 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
          }`}
        >
          {BRAND_IDENTITY.brandMarkTitle}
        </p>

        {/* Step 5: Powered by Universal AI Learning */}
        <p
          className={`mt-2 text-xs sm:text-sm font-semibold tracking-wider text-[#F98F08] transition-all duration-500 ${
            step >= 5 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
          }`}
        >
          {BRAND_IDENTITY.poweredByProduct}
        </p>

        {/* Step 6: Tagline */}
        <p
          className={`mt-2 text-xs text-[#C7DCFF] transition-all duration-700 ${
            step >= 6 ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {BRAND_IDENTITY.taglineFull}
        </p>
      </div>

      <button
        type="button"
        onClick={onComplete}
        className="absolute bottom-8 right-8 rounded-full border border-[#C5D7FF]/30 bg-[#102C5C]/80 px-4 py-2 text-xs font-semibold text-[#C5D7FF] hover:text-white hover:border-[#3B82F6] transition cursor-pointer"
      >
        Skip Intro →
      </button>
    </div>
  );
}
