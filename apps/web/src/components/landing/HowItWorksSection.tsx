import { ArrowRight } from 'lucide-react';

const STEPS = [
  {
    step: '01',
    title: 'LEARN',
    description: 'Master core concepts with structured syllabuses and authorised notes.',
  },
  {
    step: '02',
    title: 'EXPLORE',
    description: 'Connect chapters using mind maps, flashcards, and curated resources.',
  },
  {
    step: '03',
    title: 'PRACTICE',
    description: 'Solve daily practice problems, PYQs, and server-timed mock exams.',
  },
  {
    step: '04',
    title: 'ANALYSE',
    description: 'Measure topic-level accuracy, time spent, and error patterns.',
  },
  {
    step: '05',
    title: 'IMPROVE',
    description: 'Follow adaptive revision cycles targeting weak areas automatically.',
  },
  {
    step: '06',
    title: 'ACHIEVE',
    description: 'Build exam readiness with clear countdowns and milestone streaks.',
  },
];

export function HowItWorksSection() {
  return (
    <section className="bg-[#071B45] text-white py-16 lg:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#3B82F6]">
            Guided Learning Loop
          </p>
          <h2 className="mt-2 text-2xl sm:text-4xl font-extrabold tracking-tight">
            How It Works
          </h2>
          <p className="mt-3 text-sm sm:text-base text-[#C5D7FF] tracking-wide font-semibold">
            LEARN → EXPLORE → PRACTICE → ANALYSE → IMPROVE → ACHIEVE
          </p>
        </div>

        <ol className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          {STEPS.map((item, idx) => (
            <li
              key={item.title}
              className="relative rounded-2xl border border-[#C5D7FF]/20 bg-[#102C5C] p-5 flex flex-col justify-between hover:border-[#3B82F6] transition"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-[#3B82F6]">
                    {item.step}
                  </span>
                  {idx < STEPS.length - 1 && (
                    <ArrowRight
                      aria-hidden="true"
                      className="hidden lg:block h-4 w-4 text-[#C5D7FF]/50"
                    />
                  )}
                </div>
                <h3 className="mt-3 text-base font-extrabold tracking-wide text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs text-[#C5D7FF]/90 leading-relaxed">
                  {item.description}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
