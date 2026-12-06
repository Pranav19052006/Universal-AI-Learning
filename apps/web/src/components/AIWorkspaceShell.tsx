import {
  Bookmark,
  Brain,
  ClipboardCheck,
  FileText,
  Layers,
  MessageSquareText,
  Network,
  Sparkles,
  Target,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { AppShell } from './AppShell';

const AI_NAV_ITEMS = [
  { to: '/ai', label: 'AI Hub', icon: Sparkles, end: true },
  { to: '/ai/tutor', label: 'AI Tutor', icon: Brain },
  { to: '/ai/notes', label: 'AI Notes', icon: FileText },
  { to: '/ai/mind-maps', label: 'Mind Maps', icon: Network },
  { to: '/ai/flashcards', label: 'Flashcards', icon: Layers },
  { to: '/ai/quizzes', label: 'AI Quizzes', icon: ClipboardCheck },
  { to: '/ai/document-chat', label: 'Doc Q&A', icon: MessageSquareText },
  { to: '/ai/revision', label: 'Revision', icon: Target },
  { to: '/ai/saved', label: 'Saved AI', icon: Bookmark },
];

export function AIWorkspaceShell({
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
      aria-label="AI Learning Engine navigation"
      className="flex items-center gap-1.5 overflow-x-auto pt-1"
    >
      {AI_NAV_ITEMS.map((item) => {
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
    <AppShell
      surface="navy"
      title={title}
      subtitle={subtitle}
      subNav={subNav}
    >
      {children}
    </AppShell>
  );
}
