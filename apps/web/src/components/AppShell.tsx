import { BRAND_IDENTITY, type LearningResourceDTO } from '@universal-ai-learning/shared';
import {
  BarChart3,
  BookOpenCheck,
  Brain,
  CalendarClock,
  ChevronDown,
  ClipboardCheck,
  FileStack,
  FolderKanban,
  HelpCircle,
  Home,
  Languages,
  LogIn,
  LogOut,
  Menu,
  PlaySquare,
  Search,
  Settings,
  UserCircle2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage, type TranslationKey } from '../context/LanguageContext';
import { API_BASE_URL, apiRequest } from '../lib/apiClient';
import { BrandLogoPlaceholder } from './BrandLogoPlaceholder';
import { NotificationBell } from './NotificationBell';

const SERVER_ORIGIN = API_BASE_URL.replace(/\/api\/v1$/, '');

export interface SidebarNavItem {
  id: string;
  to: string;
  labelKey: TranslationKey;
  icon: typeof Home;
  matches: string[];
}

export const APP_SIDEBAR_ITEMS: SidebarNavItem[] = [
  {
    id: 'home',
    to: '/dashboard',
    labelKey: 'navHome',
    icon: Home,
    matches: ['/', '/dashboard'],
  },
  {
    id: 'lecture',
    to: '/lectures',
    labelKey: 'navLecture',
    icon: PlaySquare,
    matches: ['/lectures', '/resources', '/library'],
  },
  {
    id: 'notes-prep',
    to: '/study-prep',
    labelKey: 'navNotesPrep',
    icon: BookOpenCheck,
    matches: [
      '/study-prep',
      '/ai/notes',
      '/ai/mind-maps',
      '/ai/flashcards',
      '/ai/document-chat',
      '/ai/revision',
      '/ai/saved',
      '/ai/quizzes',
      '/ai',
    ],
  },
  {
    id: 'tutor',
    to: '/ai/tutor',
    labelKey: 'navTutor',
    icon: Brain,
    matches: ['/ai/tutor'],
  },
  {
    id: 'tests',
    to: '/exams',
    labelKey: 'navTests',
    icon: ClipboardCheck,
    matches: ['/exams', '/weekly-test'],
  },
  {
    id: 'planner',
    to: '/planner',
    labelKey: 'navPlanner',
    icon: CalendarClock,
    matches: ['/planner'],
  },
  {
    id: 'progress',
    to: '/progress',
    labelKey: 'navProgress',
    icon: BarChart3,
    matches: ['/progress', '/study-tracker', '/motivation'],
  },
  {
    id: 'profile',
    to: '/profile',
    labelKey: 'navProfile',
    icon: UserCircle2,
    matches: ['/profile', '/onboarding'],
  },
  {
    id: 'settings',
    to: '/settings',
    labelKey: 'navSettings',
    icon: Settings,
    matches: ['/settings', '/notifications', '/integrations'],
  },
];

const QUICK_SEARCH_ROUTES = [
  { label: 'Lecture Dashboard & Player', labelHi: 'लेक्चर डैशबोर्ड व प्लेयर', to: '/lectures', tag: 'Lecture' },
  { label: 'Notes & Exam Preparation Hub', labelHi: 'नोट्स एवं परीक्षा तैयारी केंद्र', to: '/study-prep', tag: 'Prep' },
  { label: 'AI Doubt Tutor (Hindi / English + Image)', labelHi: 'AI डाउट ट्यूटर', to: '/ai/tutor', tag: 'AI' },
  { label: 'Detailed / Short / Revision / Formula Notes', labelHi: 'विस्तृत / शॉर्ट / सूत्र नोट्स', to: '/ai/notes', tag: 'Notes' },
  { label: 'Visual Mind Maps', labelHi: 'माइंड मैप्स', to: '/ai/mind-maps', tag: 'Mind Map' },
  { label: 'Flashcards & Memory Decks', labelHi: 'फ्लैशकार्ड्स', to: '/ai/flashcards', tag: 'Revision' },
  { label: 'PYQ Explorer (Verified Official Sources)', labelHi: 'PYQ एक्सप्लोरर', to: '/exams/pyqs', tag: 'PYQ' },
  { label: 'Daily Practice Problems (DPP)', labelHi: 'दैनिक अभ्यास (DPP)', to: '/exams/dpp', tag: 'DPP' },
  { label: 'Mock Tests & Expected Questions', labelHi: 'मॉक टेस्ट व संभावित प्रश्न', to: '/exams/mock-tests', tag: 'Exam' },
  { label: 'Study Analytics & Weak Topics', labelHi: 'प्रगति विश्लेषण व कमजोर विषय', to: '/progress', tag: 'Analytics' },
  { label: 'AI Provider Settings (Gemini, Groq, OpenRouter)', labelHi: 'AI प्रदाता सेटिंग्स', to: '/settings', tag: 'Settings' },
];

function isNavItemActive(pathname: string, item: SidebarNavItem): boolean {
  if (item.id === 'home') {
    return pathname === '/' || pathname === '/dashboard';
  }
  if (item.id === 'tutor') {
    return pathname.startsWith('/ai/tutor');
  }
  if (item.id === 'notes-prep') {
    if (pathname.startsWith('/ai/tutor')) return false;
    return item.matches.some((m) =>
      m === '/ai' ? pathname === '/ai' : pathname.startsWith(m),
    );
  }
  return item.matches.some((m) => pathname.startsWith(m));
}

export function AppShell({
  title,
  subtitle,
  children,
  surface = 'light',
  headerSlot,
  subNav,
}: {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  surface?: 'light' | 'navy';
  headerSlot?: ReactNode;
  subNav?: ReactNode;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { profile, user, isSignedInAccount, logoutAccount } = useAuth();
  const { lang, toggleLanguage, t } = useLanguage();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [resources, setResources] = useState<LearningResourceDTO[]>([]);

  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMobileNavOpen(false);
    setProfileMenuOpen(false);
    setSearchOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    apiRequest<LearningResourceDTO[]>('/resources?limit=25')
      .then(setResources)
      .catch(() => setResources([]));
  }, []);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
      if (
        searchBoxRef.current &&
        !searchBoxRef.current.contains(event.target as Node)
      ) {
        setSearchOpen(false);
      }
    }
    function handleEsc(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMobileNavOpen(false);
        setProfileMenuOpen(false);
        setSearchOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const routeMatches = QUICK_SEARCH_ROUTES.filter(
      (r) =>
        r.label.toLowerCase().includes(q) ||
        r.labelHi.toLowerCase().includes(q) ||
        r.tag.toLowerCase().includes(q),
    )
      .slice(0, 5)
      .map((r) => ({
        title: lang === 'hi' ? r.labelHi : r.label,
        subtitle: r.tag,
        to: r.to,
      }));

    const resourceMatches = resources
      .filter(
        (res) =>
          res.title.toLowerCase().includes(q) ||
          (res.subjectName ?? '').toLowerCase().includes(q) ||
          (res.chapterTitle ?? '').toLowerCase().includes(q),
      )
      .slice(0, 4)
      .map((res) => ({
        title: res.title,
        subtitle: `${res.resourceType} • ${res.subjectName ?? 'Library'}`,
        to: `/resources/${res.id}`,
      }));

    return [...resourceMatches, ...routeMatches].slice(0, 7);
  }, [searchQuery, resources, lang]);

  const avatarSrc = profile?.avatarUrl
    ? profile.avatarUrl.startsWith('http')
      ? profile.avatarUrl
      : `${SERVER_ORIGIN}${profile.avatarUrl}`
    : null;
  const initials = (profile?.fullName ?? 'GL')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const mainBgClass =
    surface === 'navy'
      ? 'bg-[#061D43] text-[#FFFFFF]'
      : 'bg-[#F3F6FB] text-[#082B63]';

  return (
    <div className={`min-h-screen flex flex-col ${mainBgClass}`}>
      {/* TOP HEADER */}
      <header className="sticky top-0 z-40 border-b border-white/15 bg-[#082B63] text-[#FFFFFF] shadow-sm">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-3 sm:px-6 py-2.5">
          {/* Left: Mobile Drawer Button + VIDYA × VIGYAN Logo & Attribution */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen((prev) => !prev)}
              className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-[#0A2E6E] text-[#FDFDFD] hover:border-[#F98F08] transition cursor-pointer"
            >
              {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            <Link
              to="/dashboard"
              className="flex items-center gap-2.5 sm:gap-3 min-w-0 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F98F08]"
            >
              <BrandLogoPlaceholder size="sm" />
              <div className="min-w-0">
                <div className="truncate text-sm sm:text-base font-extrabold tracking-wide text-[#FDFDFD]">
                  {BRAND_IDENTITY.brandMarkTitle}
                </div>
                <div className="truncate text-[10px] font-semibold tracking-wider text-[#F98F08]">
                  {BRAND_IDENTITY.poweredByProduct}
                </div>
              </div>
            </Link>
          </div>

          {/* Center: Global Search Bar (Desktop & Tablet) */}
          <div
            ref={searchBoxRef}
            className="hidden md:block relative flex-1 max-w-md mx-2"
          >
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#C7DCFF]/80" />
              <input
                type="search"
                aria-label="Global workspace search"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchResults[0]) {
                    navigate(searchResults[0].to);
                    setSearchOpen(false);
                  }
                }}
                placeholder={t('searchPlaceholder')}
                className="w-full rounded-xl border border-white/20 bg-[#061D43] pl-9 pr-3 py-2 text-xs text-white placeholder-[#C7DCFF]/75 focus:border-[#FF9418] focus:bg-[#0A3070] focus:outline-none transition"
              />
            </div>

            {searchOpen && searchQuery.trim().length > 0 && (
              <div
                role="listbox"
                aria-label="Search suggestions"
                className="absolute left-0 right-0 mt-1.5 rounded-2xl border border-slate-200 bg-[#FFFFFF] text-[#082B63] shadow-xl overflow-hidden z-50"
              >
                {searchResults.length === 0 ? (
                  <div className="px-4 py-3 text-xs text-slate-600">
                    {t('noSearchMatches')}
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {searchResults.map((item) => (
                      <button
                        key={`${item.to}-${item.title}`}
                        type="button"
                        onClick={() => {
                          navigate(item.to);
                          setSearchOpen(false);
                        }}
                        className="w-full flex items-center justify-between gap-2 px-4 py-2.5 text-left hover:bg-[#F3F6FB] transition cursor-pointer"
                      >
                        <span className="text-xs font-semibold text-[#082B63] truncate">
                          {item.title}
                        </span>
                        <span className="shrink-0 rounded-md bg-[#082B63]/10 px-2 py-0.5 text-[10px] font-semibold text-[#082B63]">
                          {item.subtitle}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Brand pill / Welcome + Hindi/English Toggle + Notifications + Profile Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden xl:flex flex-col items-end mr-1 leading-tight">
              <span className="text-[11px] text-[#C7DCFF]">
                {t('welcome')},
              </span>
              <span className="text-xs font-bold text-[#FFFFFF] max-w-[140px] truncate">
                {profile?.fullName ?? 'Guest Learner'}
              </span>
            </div>

            <button
              type="button"
              aria-label="Switch language between English and Hindi"
              onClick={() => void toggleLanguage()}
              title={
                lang === 'en'
                  ? 'Switch interface to हिन्दी (Hindi)'
                  : 'Switch interface to English'
              }
              className="group inline-flex items-center gap-1.5 rounded-xl border border-[#FF9418]/70 bg-[#061D43] px-2.5 py-2 text-xs font-bold text-[#FFFFFF] hover:bg-[#FF9418] hover:text-[#061D43] transition cursor-pointer"
            >
              <Languages className="h-3.5 w-3.5 text-[#FF9418] group-hover:text-[#061D43]" />
              <span>{t('langToggle')}</span>
            </button>

            <NotificationBell />

            <div ref={profileMenuRef} className="relative">
              <button
                type="button"
                aria-label="Open student profile menu"
                aria-expanded={profileMenuOpen}
                onClick={() => setProfileMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 sm:gap-2 rounded-xl border border-white/25 bg-[#061D43] pl-1.5 pr-2 sm:pr-2.5 py-1 text-xs font-semibold text-[#FFFFFF] hover:border-[#FF9418] transition cursor-pointer"
              >
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt={profile?.fullName ?? 'Student avatar'}
                    className="h-7 w-7 rounded-full object-cover border border-[#FF9418]/70"
                  />
                ) : (
                  <span className="h-7 w-7 rounded-full bg-[#FF9418] text-[#061D43] font-extrabold text-[11px] flex items-center justify-center">
                    {initials || 'GL'}
                  </span>
                )}
                <span className="hidden sm:inline max-w-[100px] truncate">
                  {profile?.fullName?.split(' ')[0] ?? 'Learner'}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#C7DCFF]" />
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  aria-label="Student profile menu"
                  className="absolute right-0 mt-2 w-60 rounded-2xl border border-slate-200 bg-[#FFFFFF] text-[#082B63] shadow-xl z-50 overflow-hidden"
                >
                  <div className="border-b border-slate-100 bg-[#F3F6FB] px-4 py-3">
                    <div className="text-xs font-bold text-[#082B63] truncate">
                      {profile?.fullName ?? 'Guest Learner'}
                    </div>
                    <div className="text-[11px] text-[#082B63]/75 truncate">
                      {profile?.targetExamName || profile?.educationLevel || 'Personal Learning Workspace'}
                    </div>
                  </div>
                  <div className="p-1.5 space-y-0.5 text-xs font-medium">
                    <Link
                      to="/profile"
                      role="menuitem"
                      className="flex items-center gap-2 rounded-xl px-3 py-2 hover:bg-[#F3F6FB] transition"
                    >
                      <UserCircle2 className="h-4 w-4 text-[#082B63]" />
                      {t('menuProfile')}
                    </Link>
                    <Link
                      to="/settings"
                      role="menuitem"
                      className="flex items-center gap-2 rounded-xl px-3 py-2 hover:bg-[#F3F6FB] transition"
                    >
                      <Settings className="h-4 w-4 text-[#082B63]" />
                      {t('menuSettings')}
                    </Link>
                    <Link
                      to="/resources"
                      role="menuitem"
                      className="flex items-center gap-2 rounded-xl px-3 py-2 hover:bg-[#F3F6FB] transition"
                    >
                      <FolderKanban className="h-4 w-4 text-[#22B573]" />
                      {t('menuLibrary')}
                    </Link>
                    <Link
                      to="/study-tracker"
                      role="menuitem"
                      className="flex items-center gap-2 rounded-xl px-3 py-2 hover:bg-[#F3F6FB] transition"
                    >
                      <FileStack className="h-4 w-4 text-[#FF9418]" />
                      {t('menuTracker')}
                    </Link>
                    <Link
                      to="/support"
                      role="menuitem"
                      className="flex items-center gap-2 rounded-xl px-3 py-2 hover:bg-[#F3F6FB] transition"
                    >
                      <HelpCircle className="h-4 w-4 text-slate-600" />
                      {t('menuSupport')}
                    </Link>
                    <div className="my-1 border-t border-slate-100" />
                    {isSignedInAccount ? (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          void logoutAccount().then(() => navigate('/login'));
                        }}
                        className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-rose-700 hover:bg-rose-50 transition cursor-pointer"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign Out ({user.email || user.mobileNumber || 'Account'})
                      </button>
                    ) : (
                      <Link
                        to="/login"
                        role="menuitem"
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-[#082B63] font-semibold hover:bg-[#F3F6FB] transition"
                      >
                        <LogIn className="h-4 w-4 text-[#FF9418]" />
                        Sign In / Sync Account
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* BODY: LEFT SIDEBAR + MAIN CONTENT */}
      <div className="mx-auto flex w-full max-w-[1600px] flex-1">
        {/* Desktop Fixed Left Sidebar */}
        <aside
          aria-label="Primary student sidebar"
          className="hidden lg:flex lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)] lg:overflow-y-auto w-64 shrink-0 flex-col justify-between border-r border-white/10 bg-[#061D43] text-[#FFFFFF] px-3.5 py-4"
        >
          <div className="space-y-4">
            {/* Brand Logo at top of Sidebar */}
            <Link
              to="/"
              className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-[#082B63] px-3 py-2.5 hover:border-[#FF9418]/60 transition"
            >
              <BrandLogoPlaceholder size="sm" />
              <div className="min-w-0">
                <div className="text-xs font-extrabold tracking-wide text-[#FF9418] truncate">
                  {BRAND_IDENTITY.brandMarkTitle}
                </div>
                <div className="text-[10px] font-semibold text-[#C7DCFF] truncate">
                  {BRAND_IDENTITY.productName}
                </div>
              </div>
            </Link>

            <nav className="space-y-1">
              {APP_SIDEBAR_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isNavItemActive(location.pathname, item);
                return (
                  <Link
                    key={item.id}
                    to={item.to}
                    aria-current={active ? 'page' : undefined}
                    className={`group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-all duration-150 ${
                      active
                        ? 'bg-[#FF9418] text-[#061D43] font-bold shadow-md'
                        : 'text-[#E2ECFF] font-medium hover:bg-[#082B63] hover:text-white'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 transition-transform group-hover:scale-105 ${
                        active ? 'text-[#061D43]' : 'text-[#C7DCFF]'
                      }`}
                    />
                    <span className="truncate">{t(item.labelKey)}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Bottom Tricolour Decorative Element & Tagline */}
          <div className="mt-6 rounded-2xl border border-white/10 bg-[#082B63]/90 p-3.5 text-xs space-y-2.5">
            <div className="flex h-1.5 w-full overflow-hidden rounded-full" aria-hidden="true">
              <span className="flex-1 bg-[#FF9418]" />
              <span className="flex-1 bg-[#FFFFFF]" />
              <span className="flex-1 bg-[#22B573]" />
            </div>
            <div className="font-bold text-[#FF9418] text-[11px] tracking-wide">
              {BRAND_IDENTITY.productName}
            </div>
            <p className="text-[11px] leading-relaxed text-[#C7DCFF]">
              {BRAND_IDENTITY.taglinePrimary} — {BRAND_IDENTITY.taglineSecondary}
            </p>
          </div>
        </aside>

        {/* Mobile / Tablet Collapsible Drawer Overlay */}
        {mobileNavOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-black/55 backdrop-blur-xs"
              onClick={() => setMobileNavOpen(false)}
            />
            <aside
              aria-label="Mobile navigation drawer"
              className="relative z-10 flex w-72 max-w-[85vw] flex-col justify-between bg-[#061D43] text-[#FFFFFF] p-4 shadow-2xl overflow-y-auto"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-white/15 pb-3">
                  <div className="flex items-center gap-2.5">
                    <BrandLogoPlaceholder size="sm" />
                    <div>
                      <div className="text-xs font-extrabold text-[#FF9418]">
                        {BRAND_IDENTITY.brandMarkTitle}
                      </div>
                      <div className="text-[10px] text-[#C7DCFF] font-semibold">
                        {BRAND_IDENTITY.productName}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Close navigation menu"
                    onClick={() => setMobileNavOpen(false)}
                    className="rounded-lg p-1.5 text-[#C7DCFF] hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {/* Mobile Search */}
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#C7DCFF]" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && searchResults[0]) {
                        navigate(searchResults[0].to);
                        setMobileNavOpen(false);
                      }
                    }}
                    placeholder={t('searchPlaceholder')}
                    className="w-full rounded-xl border border-white/20 bg-[#082B63] pl-9 pr-3 py-2 text-xs text-white placeholder-[#C7DCFF]/75 focus:border-[#FF9418] focus:outline-none"
                  />
                </div>

                <nav className="space-y-1">
                  {APP_SIDEBAR_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const active = isNavItemActive(location.pathname, item);
                    return (
                      <Link
                        key={item.id}
                        to={item.to}
                        onClick={() => setMobileNavOpen(false)}
                        className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition ${
                          active
                            ? 'bg-[#FF9418] text-[#061D43] font-bold'
                            : 'text-[#E2ECFF] font-medium hover:bg-[#082B63]'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{t(item.labelKey)}</span>
                      </Link>
                    );
                  })}
                </nav>
              </div>

              <div className="mt-6 border-t border-white/15 pt-3 space-y-2">
                <div className="flex h-1 w-full overflow-hidden rounded-full" aria-hidden="true">
                  <span className="flex-1 bg-[#FF9418]" />
                  <span className="flex-1 bg-[#FFFFFF]" />
                  <span className="flex-1 bg-[#22B573]" />
                </div>
                <div className="text-[11px] text-[#C7DCFF]">
                  {BRAND_IDENTITY.taglinePrimary} — {BRAND_IDENTITY.taglineSecondary}
                </div>
              </div>
            </aside>
          </div>
        )}

        {/* Main Scroll Area */}
        <div className="flex-1 min-w-0 flex flex-col">
          {(title || subNav || headerSlot) && (
            <div
              className={
                surface === 'navy'
                  ? 'border-b border-white/15 bg-[#082B63]/80 px-4 sm:px-6 lg:px-8 py-4 space-y-3'
                  : 'border-b border-slate-200/80 bg-[#FFFFFF] px-4 sm:px-6 lg:px-8 py-4 space-y-3'
              }
            >
              {(title || headerSlot) && (
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                  {title && (
                    <div>
                      <h1
                        className={`text-xl sm:text-2xl font-extrabold tracking-tight ${
                          surface === 'navy' ? 'text-[#FFFFFF]' : 'text-[#082B63]'
                        }`}
                      >
                        {title}
                      </h1>
                      {subtitle && (
                        <p
                          className={`mt-1 text-xs sm:text-sm ${
                            surface === 'navy' ? 'text-[#C7DCFF]' : 'text-slate-600'
                          }`}
                        >
                          {subtitle}
                        </p>
                      )}
                    </div>
                  )}
                  {headerSlot}
                </div>
              )}
              {subNav}
            </div>
          )}

          <main className="flex-1 px-4 sm:px-6 lg:px-8 py-5 sm:py-6 pb-20 md:pb-8 space-y-6">
            {children}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-[#FFFFFF]/95 backdrop-blur-xs px-1.5 py-1 flex items-center justify-around shadow-lg"
      >
        {[
          APP_SIDEBAR_ITEMS[0],
          APP_SIDEBAR_ITEMS[1],
          APP_SIDEBAR_ITEMS[2],
          APP_SIDEBAR_ITEMS[3],
          APP_SIDEBAR_ITEMS[6],
        ]
          .filter(Boolean)
          .map((item) => {
            const Icon = item.icon;
            const active = isNavItemActive(location.pathname, item);
            const shortLabel =
              item.labelKey === 'navNotesPrep'
                ? 'Notes'
                : item.labelKey === 'navTutor'
                  ? 'Tutor'
                  : item.labelKey === 'navProgress'
                    ? 'Progress'
                    : item.labelKey === 'navLecture'
                      ? 'Lecture'
                      : 'Home';
            return (
              <Link
                key={item.id}
                to={item.to}
                className={`flex flex-col items-center justify-center rounded-xl px-2.5 py-1 text-[10px] font-semibold transition ${
                  active
                    ? 'text-[#082B63] bg-[#FF9418]/15'
                    : 'text-slate-500 hover:text-[#082B63]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${active ? 'text-[#FF9418]' : 'text-slate-500'}`}
                />
                <span className="mt-0.5 leading-tight">{shortLabel}</span>
              </Link>
            );
          })}
      </nav>
    </div>
  );
}
