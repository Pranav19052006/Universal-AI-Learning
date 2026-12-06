import { UserRole } from '@universal-ai-learning/shared';
import {
  Award,
  Bell,
  Clock,
  Flame,
  HelpCircle,
  Shield,
  Sliders,
  Sparkles,
  Ticket,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AppShell } from './AppShell';

interface EngagementShellProps {
  title: string;
  subtitle: string;
  section: 'notifications' | 'motivation' | 'support' | 'admin';
  children: ReactNode;
}

const STUDENT_LINKS = {
  notifications: [
    { to: '/notifications', label: 'Notification Centre', icon: Bell, end: true },
    { to: '/notifications/preferences', label: 'Preferences & Push', icon: Sliders },
    { to: '/notifications/reminders', label: 'Smart Reminders', icon: Clock },
  ],
  motivation: [
    { to: '/motivation', label: 'Motivation Hub', icon: Sparkles, end: true },
    { to: '/motivation/achievements', label: 'Achievements', icon: Award },
    { to: '/motivation/streaks', label: 'Learning Streaks', icon: Flame },
  ],
  support: [
    { to: '/support', label: 'Support Centre', icon: HelpCircle, end: true },
    { to: '/support/tickets', label: 'My Support Tickets', icon: Ticket },
  ],
};

const ADMIN_LINKS = [
  { to: '/admin', label: 'Platform Overview', end: true },
  { to: '/admin/students', label: 'Student Management' },
  { to: '/admin/content', label: 'Content Management' },
  { to: '/admin/questions', label: 'Question & PYQ Review' },
  { to: '/admin/announcements', label: 'Announcements' },
  { to: '/admin/notifications', label: 'Notification Delivery' },
  { to: '/admin/support', label: 'Support Desk' },
  { to: '/admin/ai-settings', label: 'AI Provider Settings' },
  { to: '/admin/monitoring', label: 'System Monitoring' },
];

export function EngagementShell({
  title,
  subtitle,
  section,
  children,
}: EngagementShellProps) {
  const { user } = useAuth();
  const isAdmin =
    user?.role === UserRole.ADMIN || user?.role === UserRole.SUPER_ADMIN;

  const headerSlot = isAdmin ? (
    <Link
      to="/admin"
      className="inline-flex items-center gap-1.5 rounded-xl border border-[#F98F08]/50 bg-[#00205C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1A6290]"
    >
      <Shield className="h-3.5 w-3.5 text-[#F98F08]" />
      Admin Desk
    </Link>
  ) : undefined;

  const subNav = (
    <nav aria-label={`${section} navigation`} className="flex flex-wrap gap-2 pt-1">
      {section === 'admin'
        ? ADMIN_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? 'bg-[#F98F08] text-[#00205C] shadow'
                    : 'bg-[#00205C]/70 text-[#C7DCFF] hover:bg-[#1A6290]/40 hover:text-white'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))
        : STUDENT_LINKS[section].map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `inline-flex items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                    isActive
                      ? 'bg-[#F98F08] text-[#00205C] shadow'
                      : 'bg-[#00205C]/70 text-[#C7DCFF] hover:bg-[#1A6290]/40 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </NavLink>
            );
          })}
    </nav>
  );

  return (
    <AppShell
      surface="navy"
      title={title}
      subtitle={subtitle}
      headerSlot={headerSlot}
      subNav={subNav}
    >
      {children}
    </AppShell>
  );
}
