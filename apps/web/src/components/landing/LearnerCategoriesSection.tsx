import { ArrowRight, Award, Briefcase, GraduationCap, School } from 'lucide-react';
import { Link } from 'react-router-dom';

const CATEGORIES = [
  {
    id: 'school',
    code: 'A',
    title: 'SCHOOL LEARNING',
    icon: School,
    badge: 'Classes 1–12',
    description:
      'Classes 1–12, CBSE, ICSE, state boards, NCERT, Olympiads and scholarship exams.',
    highlights: ['CBSE, ICSE & State Boards', 'NCERT Concept Clarity', 'Olympiads & Scholarships'],
    actionLabel: 'Explore School Track',
    to: '/learning#school',
    accent: 'from-blue-500/20 to-indigo-500/10',
  },
  {
    id: 'college',
    code: 'B',
    title: 'COLLEGE LEARNING',
    icon: GraduationCap,
    badge: 'UG / PG / Diploma',
    description:
      'Engineering, medical, arts, science, commerce, diploma, UG and PG, semester exams and placements.',
    highlights: ['Engineering, Medical & Core', 'Semester Exam Readiness', 'Campus Placement Prep'],
    actionLabel: 'Explore College Track',
    to: '/learning#college',
    accent: 'from-sky-500/20 to-blue-600/10',
  },
  {
    id: 'competitive',
    code: 'C',
    title: 'COMPETITIVE EXAM PREPARATION',
    icon: Award,
    badge: 'National & State Exams',
    description:
      'NEET, JEE, UPSC, SSC, Banking, Railway, NDA, CDS, CUET, CLAT, CAT, GATE, ESE and state-level examinations.',
    highlights: ['Medical, Engineering & Defence', 'UPSC, SSC, Banking & Railway', 'CUET, CLAT, CAT, GATE & ESE'],
    actionLabel: 'Browse Examinations',
    to: '/examinations',
    accent: 'from-indigo-500/20 to-blue-500/10',
  },
  {
    id: 'professional',
    code: 'D',
    title: 'PROFESSIONAL LEARNING',
    icon: Briefcase,
    badge: 'Tech & Career Growth',
    description:
      'Programming, AI/ML, data science, cybersecurity, cloud, DevOps, certifications and career development.',
    highlights: ['AI/ML, Cloud & Cybersecurity', 'Global Certifications', 'Interviews & Career Growth'],
    actionLabel: 'Explore Professional Track',
    to: '/professional-learning',
    accent: 'from-cyan-500/20 to-blue-500/10',
  },
];

export function LearnerCategoriesSection() {
  return (
    <section id="learning" className="bg-white text-[#071B45] py-16 lg:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#3B82F6]">
            Every Stage of Education
          </p>
          <h2 className="mt-2 text-2xl sm:text-4xl font-extrabold tracking-tight">
            Four Dedicated Learner Ecosystems
          </h2>
          <p className="mt-3 text-base text-[#102C5C]">
            Tailored syllabuses, marking rules, and structured study workflows for every
            academic and career milestone.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            return (
              <article
                key={cat.id}
                id={cat.id}
                className={`rounded-2xl border border-[#C5D7FF] bg-gradient-to-br ${cat.accent} bg-[#F8FAFF] p-6 sm:p-8 flex flex-col justify-between shadow-sm hover:shadow-lg hover:border-[#3B82F6] transition`}
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="inline-flex items-center gap-2.5">
                      <div className="h-11 w-11 rounded-xl bg-[#071B45] text-white flex items-center justify-center">
                        <Icon className="h-5 w-5 text-[#C5D7FF]" />
                      </div>
                      <span className="text-xs font-bold tracking-widest text-[#3B82F6]">
                        CATEGORY {cat.code}
                      </span>
                    </div>
                    <span className="rounded-full bg-[#102C5C] px-3 py-1 text-xs font-medium text-[#C5D7FF]">
                      {cat.badge}
                    </span>
                  </div>

                  <h3 className="mt-5 text-xl font-bold text-[#071B45]">{cat.title}</h3>
                  <p className="mt-2 text-sm text-[#102C5C] leading-relaxed">
                    {cat.description}
                  </p>

                  <ul className="mt-4 flex flex-wrap gap-2">
                    {cat.highlights.map((h) => (
                      <li
                        key={h}
                        className="rounded-lg bg-white border border-[#C5D7FF] px-2.5 py-1 text-xs font-medium text-[#071B45]"
                      >
                        {h}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 pt-4 border-t border-[#C5D7FF]/60">
                  <Link
                    to={cat.to}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#3B82F6] hover:text-[#071B45] transition"
                  >
                    <span>{cat.actionLabel}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
