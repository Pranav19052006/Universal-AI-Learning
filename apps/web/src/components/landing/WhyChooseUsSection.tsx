import { CheckCircle2, Layers, Lock, Smartphone } from 'lucide-react';

const PILLARS = [
  {
    icon: Layers,
    title: 'Unified Cross-Platform Ecosystem',
    description:
      'Seamless continuity across Web and native Android powered by a single secure backend and shared academic taxonomy.',
  },
  {
    icon: Lock,
    title: 'Security & Privacy First',
    description:
      'Strict user-level data isolation, encrypted sessions, HttpOnly refresh cookies on web, and Android SecureStore.',
  },
  {
    icon: CheckCircle2,
    title: 'Configurable Exam & Marking Architecture',
    description:
      'Adaptable to School boards, University semesters, +4/-1 competitive patterns, and professional certification blueprints.',
  },
  {
    icon: Smartphone,
    title: 'Designed for Real Learners',
    description:
      'Fast, accessible layouts with reduced-motion support and zero desktop-shrunk compromises on mobile.',
  },
];

export function WhyChooseUsSection() {
  return (
    <section className="bg-[#F4F8FF] text-[#071B45] py-16 lg:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#3B82F6]">
            Why Choose Us
          </p>
          <h2 className="mt-2 text-2xl sm:text-4xl font-extrabold tracking-tight">
            Built for Reliability, Depth &amp; Clarity
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <article
                key={pillar.title}
                className="rounded-2xl border border-[#C5D7FF] bg-white p-6 shadow-sm"
              >
                <div className="h-10 w-10 rounded-xl bg-[#071B45] flex items-center justify-center">
                  <Icon className="h-5 w-5 text-[#3B82F6]" />
                </div>
                <h3 className="mt-4 text-base font-bold text-[#071B45]">
                  {pillar.title}
                </h3>
                <p className="mt-2 text-sm text-[#102C5C] leading-relaxed">
                  {pillar.description}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
