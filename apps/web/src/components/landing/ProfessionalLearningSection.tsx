import {
  Award,
  Brain,
  Briefcase,
  Cloud,
  Code2,
  Cpu,
  Database,
  Globe,
  Link2,
  Shield,
  Smartphone,
  Terminal,
} from 'lucide-react';

const PROFESSIONAL_TRACKS = [
  { title: 'Programming', icon: Code2 },
  { title: 'Web Development', icon: Globe },
  { title: 'App Development', icon: Smartphone },
  { title: 'Artificial Intelligence', icon: Brain },
  { title: 'Machine Learning', icon: Cpu },
  { title: 'Data Science', icon: Database },
  { title: 'Cybersecurity', icon: Shield },
  { title: 'Cloud Computing', icon: Cloud },
  { title: 'DevOps', icon: Terminal },
  { title: 'Interview Preparation', icon: Briefcase },
  { title: 'Certifications', icon: Award },
  { title: 'Internships & Career Development', icon: Link2 },
];

const SUPPORTED_INTEGRATIONS = [
  {
    name: 'Google Calendar Sync',
    status: 'Supported Integration Architecture (Phase 8)',
    detail: 'Sync adaptive study tasks and exam deadlines via user-authorised OAuth.',
  },
  {
    name: 'Authorised Document Import',
    status: 'Permitted Resource Workflow (Phase 4 & 8)',
    detail: 'Import personal study PDFs and notes with strict user rights attestation.',
  },
  {
    name: 'Official Certification Frameworks',
    status: 'Configurable Track Schemas',
    detail: 'Track domain weightages and scenario practice without bypassing vendor paywalls.',
  },
];

export function ProfessionalLearningSection() {
  return (
    <section id="professional-learning" className="bg-white text-[#071B45] py-16 lg:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#3B82F6]">
            Career &amp; Engineering Upskilling
          </p>
          <h2 className="mt-2 text-2xl sm:text-4xl font-extrabold tracking-tight">
            Professional Learning Ecosystem
          </h2>
          <p className="mt-3 text-base text-[#102C5C]">
            Structured skill roadmaps, certification readiness, and interview practice for
            engineers, analysts, and technology leaders.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {PROFESSIONAL_TRACKS.map((track) => {
            const Icon = track.icon;
            return (
              <div
                key={track.title}
                className="rounded-xl border border-[#C5D7FF] bg-[#F8FAFF] p-4 flex items-center gap-3 hover:border-[#3B82F6] transition"
              >
                <div className="h-9 w-9 rounded-lg bg-[#071B45] text-[#C5D7FF] flex items-center justify-center shrink-0">
                  <Icon className="h-4 w-4 text-[#3B82F6]" />
                </div>
                <span className="text-sm font-semibold text-[#071B45]">
                  {track.title}
                </span>
              </div>
            );
          })}
        </div>

        <div className="mt-10 rounded-2xl bg-[#071B45] p-6 sm:p-8 text-white">
          <h3 className="text-base font-bold text-white">
            Permitted Resource Links &amp; Official Integrations
          </h3>
          <p className="mt-1 text-xs text-[#C5D7FF]">
            External platforms are integrated strictly via user-consented OAuth and permitted
            learning standards.
          </p>
          <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
            {SUPPORTED_INTEGRATIONS.map((item) => (
              <div
                key={item.name}
                className="rounded-xl bg-[#102C5C] border border-[#C5D7FF]/15 p-4"
              >
                <div className="text-sm font-bold text-white">{item.name}</div>
                <div className="mt-1 text-[11px] font-semibold text-[#3B82F6]">
                  {item.status}
                </div>
                <p className="mt-2 text-xs text-[#C5D7FF]/90 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
