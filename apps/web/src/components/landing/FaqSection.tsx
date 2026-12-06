import { ChevronDown } from 'lucide-react';
import { useState } from 'react';

const FAQS = [
  {
    q: 'Who can use UNIVERSAL AI LEARNING?',
    a: 'School students (Classes 1–12 across CBSE, ICSE, State boards, NCERT & Olympiads), college learners (UG/PG/Diploma), competitive examination aspirants (NEET, JEE, UPSC, SSC, GATE, CAT, CLAT, etc.), and working professionals.',
  },
  {
    q: 'Do I need an account to explore the platform?',
    a: 'Public information, learning categories, and the examination catalogue are open to browse. Personalised study profiles, saved progress, and upcoming AI study tools require secure registration and login.',
  },
  {
    q: 'How are examinations and marking schemes supported?',
    a: 'Examinations, syllabuses, durations, and positive/negative marking rules are stored as configurable database schemas so new exams can be added cleanly without hardcoding.',
  },
  {
    q: 'Which features are currently live vs upcoming?',
    a: 'Authentication, email/mobile verification flows, user profile preferences, and the configurable public examination catalogue are active. AI Tutor, RAG PDF study, Mind Maps, Flashcards, PYQ/DPP, and Timed Exams are rolling out in upcoming phases.',
  },
];

export function FaqSection() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section className="bg-white text-[#071B45] py-16 lg:py-20">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#3B82F6]">
            Questions &amp; Answers
          </p>
          <h2 className="mt-2 text-2xl sm:text-4xl font-extrabold tracking-tight">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="mt-10 space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={item.q}
                className="rounded-2xl border border-[#C5D7FF] bg-[#F8FAFF] overflow-hidden"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 font-semibold text-sm sm:text-base text-[#071B45] hover:bg-[#EBF2FF]/60 transition cursor-pointer"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-5 w-5 text-[#3B82F6] shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm text-[#102C5C] leading-relaxed">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
