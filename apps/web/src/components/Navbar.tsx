import { BRAND_IDENTITY } from '@universal-ai-learning/shared';
import { BookOpen, LayoutDashboard, Menu, User, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { BrandLogoPlaceholder } from './BrandLogoPlaceholder';
import { NotificationBell } from './NotificationBell';

const NAV_ITEMS = [
  { label: 'Dashboard', to: '/' },
  { label: 'Library', to: '/resources' },
  { label: 'PW & Batches', to: '/integrations/pw' },
  { label: 'AI Engine', to: '/ai' },
  { label: 'Exams & PYQs', to: '/exams' },
  { label: 'Study Tracker', to: '/study-tracker' },
  { label: 'Weekly Test', to: '/weekly-test' },
];

export function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-[#C5D7FF]/15 bg-[#071B45]/95 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-18 items-center justify-between gap-4 py-3">
          <Link
            to="/"
            className="flex items-center gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] rounded-lg"
          >
            <BrandLogoPlaceholder size="sm" />
            <div>
              <div className="text-sm sm:text-base font-bold tracking-wide text-white leading-tight">
                {BRAND_IDENTITY.brandMarkTitle}
              </div>
              <div className="text-[11px] font-medium tracking-wide text-[#C5D7FF]">
                {BRAND_IDENTITY.poweredByProduct}
              </div>
            </div>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-1"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `px-3 py-2 rounded-lg text-sm font-medium transition ${
                    isActive
                      ? 'bg-[#102C5C] text-white'
                      : 'text-[#C5D7FF] hover:text-white hover:bg-[#102C5C]/60'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden lg:flex items-center gap-2.5">
            <NotificationBell />
            <Link
              to="/study-tracker"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#102C5C] border border-[#C5D7FF]/25 px-3.5 py-2 text-xs font-semibold text-white hover:border-[#3B82F6] transition"
            >
              <BookOpen className="h-3.5 w-3.5 text-orange-400" />
              Study Tracker
            </Link>
            <Link
              to="/profile"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-600 transition"
            >
              <User className="h-3.5 w-3.5" />
              Preferences &amp; Backup
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-primary-menu"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden inline-flex items-center justify-center rounded-xl border border-[#C5D7FF]/25 bg-[#102C5C] p-2.5 text-white hover:bg-[#15366E] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div
            id="mobile-primary-menu"
            className="lg:hidden border-t border-[#C5D7FF]/15 py-4 space-y-2"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `block px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                    isActive
                      ? 'bg-[#102C5C] text-white'
                      : 'text-[#C5D7FF] hover:bg-[#102C5C]/60 hover:text-white'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}

            <div className="pt-3 border-t border-[#C5D7FF]/15 flex flex-col gap-2">
              <Link
                to="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#3B82F6] px-4 py-2.5 text-sm font-semibold text-white"
              >
                <LayoutDashboard className="h-4 w-4" />
                Main Dashboard
              </Link>
              <Link
                to="/profile"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl border border-[#C5D7FF]/30 px-4 py-2.5 text-center text-sm font-medium text-[#C5D7FF]"
              >
                Preferences &amp; Backup
              </Link>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
