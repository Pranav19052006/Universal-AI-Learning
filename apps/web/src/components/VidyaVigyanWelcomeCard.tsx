import {
  BookOpen,
  CalendarClock,
  ClipboardCheck,
  FileText,
  Network,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogoPlaceholder } from './BrandLogoPlaceholder';

interface VidyaVigyanWelcomeCardProps {
  resourceId?: string;
  onExplainTopicClick: () => void;
}

export function VidyaVigyanWelcomeCard({
  resourceId,
  onExplainTopicClick,
}: VidyaVigyanWelcomeCardProps) {
  const qs = resourceId ? `?resourceId=${encodeURIComponent(resourceId)}` : '';

  return (
    <article
      aria-label="VIDYA × VIGYAN AI Tutor Welcome Message"
      className="rounded-2xl bg-[#0B2354] border border-[#3B82F6]/35 p-4 sm:p-6 space-y-4 text-sm text-white shadow-md"
    >
      <div className="flex items-center gap-3 border-b border-[#C5D7FF]/15 pb-3">
        <BrandLogoPlaceholder size="sm" />
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-[#93C5FD]">
            VIDYA × VIGYAN AI Tutor
          </div>
          <div className="text-[11px] text-[#C5D7FF]">
            UNIVERSAL AI LEARNING • Personal Study Companion
          </div>
        </div>
      </div>

      <div className="space-y-2.5 leading-relaxed text-[#E2ECFF]">
        <p className="font-semibold text-white">
          Hello! I am VIDYA × VIGYAN AI Tutor, your personal learning companion at UNIVERSAL AI LEARNING.
        </p>
        <p>
          I am here to help you understand concepts, prepare for examinations, practise questions, improve your performance, and achieve your learning goals.
        </p>
        <p className="font-semibold text-emerald-300">Let&apos;s learn step by step!</p>
      </div>

      <div className="space-y-1.5 rounded-xl bg-[#071B45] border border-[#C5D7FF]/15 p-3.5 text-xs sm:text-sm">
        <h3 className="font-bold text-white">1. Understanding Your Goal</h3>
        <p className="text-[#C5D7FF]">You can use VIDYA × VIGYAN AI Tutor for:</p>
        <ul className="list-disc list-inside space-y-1 text-[#E2ECFF]">
          <li>School learning (Classes 1–12)</li>
          <li>College and university studies</li>
          <li>NEET and JEE preparation</li>
          <li>UPSC, SSC, Banking, GATE and other competitive examinations</li>
          <li>Skill development and professional learning</li>
        </ul>
      </div>

      <div className="space-y-1.5 rounded-xl bg-[#071B45] border border-[#C5D7FF]/15 p-3.5 text-xs sm:text-sm">
        <h3 className="font-bold text-white">2. How I Help You Learn</h3>
        <p className="text-[#C5D7FF]">I can help you with:</p>
        <ol className="list-decimal list-inside space-y-1 text-[#E2ECFF]">
          <li>Simple Explanations – Understand difficult concepts in easy language.</li>
          <li>Examples – Learn concepts through practical examples.</li>
          <li>Analogies – Connect difficult ideas with everyday situations.</li>
          <li>Step-by-Step Solutions – Understand mathematical and numerical problems.</li>
          <li>Notes Generation – Create detailed notes, short notes and revision notes.</li>
          <li>Mind Maps – Organise topics visually.</li>
          <li>Practice Questions – Practise MCQs and descriptive questions.</li>
          <li>Test Generation – Attempt topic-wise, chapter-wise and full-length tests.</li>
          <li>Answer Evaluation – Check your answers and understand your mistakes.</li>
          <li>Study Planning – Create daily, weekly and monthly study plans.</li>
        </ol>
      </div>

      <div className="space-y-1.5 rounded-xl bg-[#071B45] border border-[#C5D7FF]/15 p-3.5 text-xs sm:text-sm">
        <h3 className="font-bold text-white">3. Example: NEET Preparation</h3>
        <p className="text-[#E2ECFF]">
          If you select NEET as your examination, I can help you prepare for Physics, Chemistry, Botany and Zoology.
        </p>
        <p className="text-[#C5D7FF]">For example, if you ask:</p>
        <p className="rounded-lg bg-[#102C5C] border border-[#3B82F6]/30 px-3 py-2 font-semibold text-white">
          &ldquo;Explain Newton&apos;s Second Law.&rdquo;
        </p>
        <p className="text-[#E2ECFF]">
          I will explain it in simple language, introduce the formula, solve a numerical example, connect it with a real-life situation and provide practice questions.
        </p>
      </div>

      <div className="space-y-1.5 rounded-xl bg-[#071B45] border border-[#C5D7FF]/15 p-3.5 text-xs sm:text-sm">
        <h3 className="font-bold text-white">4. How We Will Learn</h3>
        <p className="font-semibold text-[#93C5FD]">
          Understand → Explore → Practise → Test → Analyse → Improve → Achieve
        </p>
        <p className="text-[#E2ECFF]">
          The aim is not just to memorise answers. It is to understand concepts and apply your knowledge confidently.
        </p>
      </div>

      <div className="space-y-1.5 rounded-xl bg-[#071B45] border border-[#C5D7FF]/15 p-3.5 text-xs sm:text-sm">
        <h3 className="font-bold text-white">5. Let&apos;s Start Learning!</h3>
        <p className="text-[#E2ECFF]">
          Tell me your class, course or examination and the topic you want to study.
        </p>
        <p className="text-[#E2ECFF]">
          You can also paste a lecture link or upload your study material to begin.
        </p>
        <div className="pt-2 text-xs text-[#C5D7FF] font-semibold space-y-0.5">
          <div className="text-white font-bold">VIDYA × VIGYAN</div>
          <div>Think. Build. Innovate.</div>
          <div>A Step Towards Viksit Bharat.</div>
        </div>
      </div>

      {/* Quick-Start Actions */}
      <div className="pt-1 space-y-2">
        <div className="text-xs font-bold uppercase tracking-wider text-[#C5D7FF]">
          Quick-Start Actions
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <button
            type="button"
            onClick={onExplainTopicClick}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-3 py-2 font-semibold text-white hover:bg-blue-600 cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Explain a Topic
          </button>
          <Link
            to={`/ai/notes${qs}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#3B82F6]/45 bg-[#071B45] px-3 py-2 font-semibold text-white hover:bg-[#3B82F6]"
          >
            <FileText className="h-3.5 w-3.5 text-[#3B82F6]" />
            Generate Notes
          </Link>
          <Link
            to={`/ai/mind-maps${qs}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#3B82F6]/45 bg-[#071B45] px-3 py-2 font-semibold text-white hover:bg-[#3B82F6]"
          >
            <Network className="h-3.5 w-3.5 text-emerald-400" />
            Create a Mind Map
          </Link>
          <Link
            to={`/ai/quizzes${qs}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#3B82F6]/45 bg-[#071B45] px-3 py-2 font-semibold text-white hover:bg-[#3B82F6]"
          >
            <ClipboardCheck className="h-3.5 w-3.5 text-amber-300" />
            Practise Questions
          </Link>
          <Link
            to="/exams/mock-tests"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#3B82F6]/45 bg-[#071B45] px-3 py-2 font-semibold text-white hover:bg-[#3B82F6]"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#93C5FD]" />
            Generate a Test
          </Link>
          <Link
            to="/planner"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#3B82F6]/45 bg-[#071B45] px-3 py-2 font-semibold text-white hover:bg-[#3B82F6]"
          >
            <CalendarClock className="h-3.5 w-3.5 text-orange-400" />
            Make a Study Plan
          </Link>
        </div>
      </div>
    </article>
  );
}
