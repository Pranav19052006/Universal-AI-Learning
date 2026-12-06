import {
  AlertTriangle,
  BarChart3,
  BookCheck,
  Calendar,
  CalendarDays,
  Clock,
  GraduationCap,
  LayoutDashboard,
  RefreshCw,
  Target,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { AppShell } from './AppShell';

const PLANNER_NAV = [
  { to: '/planner', label: 'Planner Hub', icon: LayoutDashboard, end: true },
  { to: '/planner/schedule', label: 'Daily Schedule', icon: Clock },
  { to: '/planner/weekly', label: 'Weekly Calendar', icon: Calendar },
  { to: '/planner/monthly', label: 'Monthly Calendar', icon: CalendarDays },
  { to: '/planner/goals', label: 'Study Goal Setup', icon: Target },
  { to: '/planner/syllabus', label: 'Syllabus Tracker', icon: BookCheck },
  { to: '/planner/revisions', label: 'Revision Centre', icon: RefreshCw },
  { to: '/planner/weak-topics', label: 'Weak Topics', icon: AlertTriangle },
  { to: '/planner/countdown', label: 'Exam Countdown', icon: GraduationCap },
  { to: '/planner/analytics', label: 'Performance Analytics', icon: BarChart3 },
];

export function PlannerWorkspaceShell({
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
      aria-label="Smart Study Planner navigation"
      className="flex items-center gap-1.5 overflow-x-auto pt-1"
    >
      {PLANNER_NAV.map((item) => {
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
