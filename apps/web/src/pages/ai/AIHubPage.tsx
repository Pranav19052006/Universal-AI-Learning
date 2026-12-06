import {
  ArrowRight,
  Bookmark,
  Brain,
  ClipboardCheck,
  FileText,
  Layers,
  MessageSquareText,
  Network,
  Target,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { AIWorkspaceShell } from '../../components/AIWorkspaceShell';
import { usePageMeta } from '../../hooks/usePageMeta';

const AI_MODULES = [
  {
    to: '/ai/tutor',
    title: 'AI Doubt Tutor',
    description:
      'Step-by-step answers tailored to your level and track, plus quick actions for simpler examples, analogies, math derivations, and code walkthroughs.',
    icon: Brain,
  },
  {
    to: '/ai/notes',
    title: 'AI Notes Generator',
    description:
      'Transform PDFs, DOCX, PPTX, or topics into structured notes (Very Short, Formula Sheet, Chapter-Wise, Last-Minute Revision) with section regeneration and PDF export.',
    icon: FileText,
  },
  {
    to: '/ai/mind-maps',
    title: 'Interactive Mind Maps',
    description:
      'Explore hierarchical concept trees with definitions, formulas, examples, zoom/pan, expand/collapse, and targeted branch regeneration.',
    icon: Network,
  },
  {
    to: '/ai/flashcards',
    title: 'AI Flashcards',
    description:
      'Generate active-recall decks with flip interaction, shuffle mode, Known/Revision tracking, and SM-2 spaced repetition intervals.',
    icon: Layers,
  },
  {
    to: '/ai/quizzes',
    title: 'AI Quiz Generator',
    description:
      'Practice MCQs, True/False, Fill-in-Blank, Short Answer, Descriptive, Numerical, and Coding questions tagged as AI practice.',
    icon: ClipboardCheck,
  },
  {
    to: '/ai/document-chat',
    title: 'Document Q&A (RAG)',
    description:
      'Ask questions across one or multiple study resources and inspect verified page-numbered citations from your uploaded materials.',
    icon: MessageSquareText,
  },
  {
    to: '/ai/revision',
    title: 'Revision Assistant',
    description:
      'Review prioritized weak topics surfaced from missed quiz questions and flagged flashcards, plus AI-generated formula revision plans.',
    icon: Target,
  },
  {
    to: '/ai/saved',
    title: 'Saved AI Learning',
    description:
      'Access and search saved tutor explanations, notes, mind maps, flashcard decks, and quiz attempts in one organized hub.',
    icon: Bookmark,
  },
];

export function AIHubPage() {
  usePageMeta(
    'AI Learning Engine',
    'Transform your learning resources into AI tutoring, structured notes, mind maps, flashcards, quizzes, and citation-backed document Q&A.',
  );

  return (
    <AIWorkspaceShell
      title="AI Learning Engine"
      subtitle="Transform your study materials, lectures, and textbooks into clear explanations, structured notes, mind maps, flashcards, and practice quizzes."
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {AI_MODULES.map((mod) => {
          const Icon = mod.icon;
          return (
            <Link
              key={mod.to}
              to={mod.to}
              className="group rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 hover:border-[#3B82F6] p-5 flex flex-col justify-between transition"
            >
              <div>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#071B45] border border-[#3B82F6]/30 text-[#3B82F6]">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-base font-bold text-white">{mod.title}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#C5D7FF]">
                  {mod.description}
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#3B82F6] group-hover:translate-x-0.5 transition">
                Open {mod.title}
                <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </Link>
          );
        })}
      </div>
    </AIWorkspaceShell>
  );
}
