import {
  Archive,
  BarChart3,
  Bookmark,
  ClipboardCheck,
  Database,
  Flame,
  GraduationCap,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { AppShell } from './AppShell';

const EXAM_NAV_ITEMS = [
  { to: '/exams', label: 'Exam Hub', icon: GraduationCap, end: true },
  { to: '/exams/generate', label: 'Generate Questions', icon: Sparkles },
  { to: '/exams/questions', label: 'Question Bank', icon: Database },
  { to: '/exams/pyqs', label: 'PYQ Explorer', icon: Archive },
  { to: '/exams/dpp', label: 'DPP Center', icon: Flame },
  { to: '/exams/mock-tests', label: 'Mock Tests', icon: ClipboardCheck },
  { to: '/exams/bookmarks', label: 'Bookmarks', icon: Bookmark },
  { to: '/exams/incorrect', label: 'Mistake Bank', icon: XCircle },
  { to: '/exams/analytics', label: 'Analytics', icon: BarChart3 },
];

export function ExamWorkspaceShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const subNav = (
    <nav
      aria-label="Examination Engine navigation"
      className="flex items-center gap-1.5 overflow-x-auto pt-1"
    >
      {EXAM_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                isActive
                  ? 'bg-[#F98F08] text-[#00205C] shadow-sm'
                  : 'bg-[#00205C]/70 text-[#C7DCFF] hover:bg-[#1A6290]/40 hover:text-white'
              }`
            }
          >
            <Icon className="h-3.5 w-3.5" />
            {item.label}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <AppShell surface="navy" title={title} subtitle={subtitle} subNav={subNav}>
      {children}
    </AppShell>
  );
}
