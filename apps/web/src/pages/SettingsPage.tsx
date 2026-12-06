import { AppShell } from '../components/AppShell';
import { useLanguage } from '../context/LanguageContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { Bell, Clock, Languages, Layers, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

export function SettingsPage() {
  usePageMeta(
    'Workspace Settings — VIDYA × VIGYAN',
    'Manage Hindi/English UI language, notifications, smart reminders, connected batches, and study backups.',
  );

  const { lang, setLanguage } = useLanguage();

  return (
    <AppShell
      surface="light"
      title={lang === 'hi' ? 'सेटिंग्स (Settings)' : 'Workspace Settings'}
      subtitle={
        lang === 'hi'
          ? 'भाषा, सूचनाएं, अध्ययन रिमाइंडर और बैकअप प्रबंधित करें।'
          : 'Configure UI language, notifications, smart reminders, connected batches & backups.'
      }
    >
      {/* Language & Preferences Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 font-extrabold text-[#00205C]">
            <Languages className="h-5 w-5 text-[#F98F08]" />
            <h2>{lang === 'hi' ? 'इंटरफ़ेस भाषा' : 'Interface Language'}</h2>
          </div>
          <p className="text-xs text-[#1A6290]">
            Switch navigation labels, greetings, motivational quotes, and AI tutor defaults between English and Hindi.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => void setLanguage('en')}
              className={`rounded-2xl border px-4 py-3 text-sm font-bold transition cursor-pointer ${
                lang === 'en'
                  ? 'border-[#00205C] bg-[#00205C] text-white'
                  : 'border-slate-200 bg-[#F4F7FC] text-[#00205C]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => void setLanguage('hi')}
              className={`rounded-2xl border px-4 py-3 text-sm font-bold transition cursor-pointer ${
                lang === 'hi'
                  ? 'border-[#00205C] bg-[#00205C] text-white'
                  : 'border-slate-200 bg-[#F4F7FC] text-[#00205C]'
              }`}
            >
              हिन्दी (Hindi)
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-3">
          <h2 className="text-base font-extrabold text-[#00205C]">
            Notifications, Connectors &amp; Workspace Backups
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <Link
              to="/notifications/preferences"
              className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-[#F4F7FC] p-4 hover:border-[#1A6290]"
            >
              <Bell className="h-5 w-5 text-[#1A6290]" />
              <div>
                <div className="font-bold text-[#00205C]">Notification Preferences</div>
                <div className="text-[#1A6290]">Quiet hours, push &amp; categories</div>
              </div>
            </Link>
            <Link
              to="/notifications/reminders"
              className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-[#F4F7FC] p-4 hover:border-[#1A6290]"
            >
              <Clock className="h-5 w-5 text-[#F98F08]" />
              <div>
                <div className="font-bold text-[#00205C]">Smart Study Reminders</div>
                <div className="text-[#1A6290]">Daily schedules &amp; exam alerts</div>
              </div>
            </Link>
            <Link
              to="/integrations/pw"
              className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-[#F4F7FC] p-4 hover:border-[#1A6290]"
            >
              <Layers className="h-5 w-5 text-orange-500" />
              <div>
                <div className="font-bold text-[#00205C]">PW &amp; Coaching Batches</div>
                <div className="text-[#1A6290]">Organise batch lectures &amp; DPPs</div>
              </div>
            </Link>
            <Link
              to="/profile"
              className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-[#F4F7FC] p-4 hover:border-[#1A6290]"
            >
              <ShieldCheck className="h-5 w-5 text-[#287747]" />
              <div>
                <div className="font-bold text-[#00205C]">JSON Data Backup</div>
                <div className="text-[#1A6290]">Export or restore local progress</div>
              </div>
            </Link>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
