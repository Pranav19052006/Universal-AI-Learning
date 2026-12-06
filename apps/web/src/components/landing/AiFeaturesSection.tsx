import {
  BarChart3,
  Bot,
  Compass,
  FileSearch,
  FileText,
  HelpCircle,
  Layers,
  MessageSquareMore,
  Network,
  RefreshCw,
} from 'lucide-react';

const AI_FEATURES = [
  {
    title: 'AI Tutor',
    icon: Bot,
    status: 'Upcoming • Phase 5',
    description:
      'Interactive concept tutoring grounded in your authorised notes and syllabus.',
  },
  {
    title: 'Doubt-Solving Assistant',
    icon: MessageSquareMore,
    status: 'Upcoming • Phase 5',
    description:
      'Step-by-step explanations for conceptual questions and numerical problem-solving.',
  },
  {
    title: 'PDF & Document Learning',
    icon: FileSearch,
    status: 'Upcoming • Phase 4–5',
    description:
      'Upload authorised notes or study documents for structured indexing and citation-backed Q&A.',
  },
  {
    title: 'AI-Generated Notes',
    icon: FileText,
    status: 'Upcoming • Phase 5',
    description:
      'Concise, syllabus-aligned revision summaries generated from structured study materials.',
  },
  {
    title: 'Mind Maps',
    icon: Network,
    status: 'Upcoming • Phase 5',
    description:
      'Visual concept hierarchies connecting chapters, formulas, and dependencies.',
  },
  {
    title: 'Flashcards',
    icon: Layers,
    status: 'Upcoming • Phase 5',
    description:
      'Spaced-repetition decks designed to strengthen long-term active recall.',
  },
  {
    title: 'Question Generation',
    icon: HelpCircle,
    status: 'Upcoming • Phase 5',
    description:
      'Custom difficulty and topic-targeted MCQ, numerical, and descriptive practice.',
  },
  {
    title: 'Personalised Learning',
    icon: Compass,
    status: 'Profile Active • Adaptive Phase 7',
    description:
      'Study tracks adapted to your learner category, target exam, and daily schedule.',
  },
  {
    title: 'Revision Assistant',
    icon: RefreshCw,
    status: 'Upcoming • Phase 7',
    description:
      'Automated 1-3-7-21 day revision queues prioritising low-confidence topics.',
  },
  {
    title: 'Learning Analytics',
    icon: BarChart3,
    status: 'Upcoming • Phase 7',
    description:
      'Accuracy trends, speed metrics, and subject mastery insights across practice and tests.',
  },
];

export function AiFeaturesSection() {
  return (
    <section id="features" className="bg-[#071B45] text-white py-16 lg:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#3B82F6]">
              Platform Capabilities Roadmap
            </p>
            <h2 className="mt-2 text-2xl sm:text-4xl font-extrabold tracking-tight">
              AI Learning Features
            </h2>
            <p className="mt-3 text-base text-[#C5D7FF]">
              Designed on a secure server-side AI architecture. Each capability is labelled
              transparently with its current rollout phase.
            </p>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {AI_FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <article
                key={feature.title}
                className="rounded-2xl border border-[#C5D7FF]/15 bg-[#102C5C] p-5 flex flex-col justify-between hover:border-[#3B82F6] transition"
              >
                <div>
                  <div className="h-10 w-10 rounded-xl bg-[#071B45] border border-[#3B82F6]/40 flex items-center justify-center">
                    <Icon className="h-5 w-5 text-[#3B82F6]" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-white">{feature.title}</h3>
                  <p className="mt-2 text-xs text-[#C5D7FF]/90 leading-relaxed">
                    {feature.description}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-[#C5D7FF]/10">
                  <span className="inline-block rounded-full bg-[#071B45] px-2.5 py-0.5 text-[10px] font-semibold text-[#C5D7FF]">
                    {feature.status}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
