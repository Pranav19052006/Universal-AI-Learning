import type { ExamCountdownDTO, LearningGoalDTO } from '@universal-ai-learning/shared';
import { Calendar, Clock, Edit3, Target, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { plannerApi } from '../lib/plannerApi';

interface ExamCountdownCardProps {
  countdown: ExamCountdownDTO | null;
  activeGoal: LearningGoalDTO | null;
  completedStudyMinutes: number;
  dailyTargetMinutes: number;
  onUpdated: () => void | Promise<void>;
}

export function ExamCountdownCard({
  countdown,
  activeGoal,
  completedStudyMinutes,
  dailyTargetMinutes,
  onUpdated,
}: ExamCountdownCardProps) {
  const { profile, updateProfile } = useAuth();
  const { t, lang } = useLanguage();

  const [editing, setEditing] = useState(false);
  const [examTitle, setExamTitle] = useState(
    activeGoal?.targetTitle || profile?.targetExamName || '',
  );
  const [examDate, setExamDate] = useState(activeGoal?.examDate ?? '');
  const [goalCategory, setGoalCategory] = useState<
    'SCHOOL' | 'COLLEGE' | 'COMPETITIVE' | 'PROFESSIONAL'
  >(activeGoal?.goalCategory ?? 'COMPETITIVE');
  const [dailyMinsInput, setDailyMinsInput] = useState(
    String(dailyTargetMinutes || 90),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const displayExamName =
    activeGoal?.targetTitle ||
    countdown?.goalTitle ||
    profile?.targetExamName ||
    (lang === 'hi' ? 'अपनी लक्ष्य परीक्षा चुनें' : 'Configure Target Examination');

  const displayDate = activeGoal?.examDate ?? countdown?.examDate ?? null;

  const computedDaysRemaining = (() => {
    if (countdown?.daysRemaining !== null && countdown?.daysRemaining !== undefined) {
      return Math.max(0, countdown.daysRemaining);
    }
    if (!displayDate) return null;
    const targetMs = new Date(`${displayDate}T00:00:00`).getTime();
    const today = new Date();
    const todayMs = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
    ).getTime();
    if (Number.isNaN(targetMs)) return null;
    return Math.max(0, Math.ceil((targetMs - todayMs) / (24 * 60 * 60 * 1000)));
  })();

  const prepPercent = countdown?.completionPercent ?? 0;
  const completedHours = (completedStudyMinutes / 60).toFixed(1);
  const dailyTargetHours = (dailyTargetMinutes / 60).toFixed(1);

  async function handleSaveTarget(e: FormEvent) {
    e.preventDefault();
    if (!examTitle.trim()) {
      setError(
        lang === 'hi'
          ? 'कृपया परीक्षा या लक्ष्य का नाम दर्ज करें।'
          : 'Please enter a target examination name.',
      );
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const targetMins = Math.max(15, Number(dailyMinsInput) || 90);
      await Promise.all([
        plannerApi.saveGoal({
          goalId: activeGoal?.id ?? null,
          goalCategory,
          educationLevel: profile?.educationLevel || 'Learner',
          courseOrDegree: profile?.targetExamName || examTitle.trim(),
          targetTitle: examTitle.trim(),
          examDate: examDate || null,
          subjects:
            activeGoal?.subjects.length
              ? activeGoal.subjects
              : ['Core Concepts', 'Practice'],
        }),
        plannerApi.saveAvailability({
          dailyStudyHours: Number((targetMins / 60).toFixed(1)),
          preferredSlot: 'EVENING',
          weeklyHolidays: [],
        }),
        updateProfile({
          targetExamName: examTitle.trim(),
          dailyStudyMinutes: targetMins,
        }),
      ]);
      await Promise.resolve(onUpdated());
      setEditing(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save target examination.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      aria-label="Exam Countdown Card"
      className="h-full rounded-2xl bg-[#082B63] p-5 sm:p-6 text-[#FFFFFF] shadow-md border border-white/10 flex flex-col justify-between gap-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#061D43] border border-[#FF9418]/35 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#FF9418]">
            <Target className="h-3.5 w-3.5" />
            {t('examCountdownTitle')}
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#FFFFFF] pt-0.5">
            {displayExamName}
          </h2>
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#C7DCFF]">
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5 text-[#FF9418]" />
              {displayDate
                ? `${lang === 'hi' ? 'परीक्षा तिथि:' : 'Exam Date:'} ${displayDate}`
                : lang === 'hi'
                  ? 'परीक्षा तिथि अभी सेट नहीं है'
                  : 'Target date not configured yet'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setExamTitle(activeGoal?.targetTitle || profile?.targetExamName || '');
            setExamDate(displayDate ?? '');
            setDailyMinsInput(String(dailyTargetMinutes || 90));
            setEditing((prev) => !prev);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-[#061D43] px-3.5 py-2 text-xs font-bold text-[#FFFFFF] hover:bg-[#FF9418] hover:text-[#061D43] hover:border-[#FF9418] transition cursor-pointer"
        >
          <Edit3 className="h-3.5 w-3.5" />
          {t('configureExam')}
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl bg-[#061D43]/80 border border-white/10 p-3.5">
          <div className="text-[11px] font-medium text-[#C7DCFF]">
            {t('daysRemaining')}
          </div>
          <div
            data-testid="countdown-days-remaining"
            className="mt-1 text-2xl sm:text-3xl font-black text-[#FF9418] tabular-nums"
          >
            {computedDaysRemaining !== null ? computedDaysRemaining : '—'}
          </div>
        </div>

        <div className="rounded-xl bg-[#061D43]/80 border border-white/10 p-3.5">
          <div className="text-[11px] font-medium text-[#C7DCFF]">
            {lang === 'hi' ? 'तैयारी प्रगति' : 'Prep Progress'}
          </div>
          <div className="mt-1 text-2xl font-extrabold text-white tabular-nums">
            {prepPercent}%
          </div>
        </div>

        <div className="rounded-xl bg-[#061D43]/80 border border-white/10 p-3.5">
          <div className="text-[11px] font-medium text-[#C7DCFF]">
            {lang === 'hi' ? 'दैनिक अध्ययन लक्ष्य' : 'Daily Study Goal'}
          </div>
          <div className="mt-1 flex items-center gap-1 text-xl font-extrabold text-white tabular-nums">
            <Clock className="h-4 w-4 text-[#FF9418]" />
            {dailyTargetHours}h
          </div>
          <div className="text-[10px] text-[#C7DCFF]/80">{dailyTargetMinutes} min/day</div>
        </div>

        <div className="rounded-xl bg-[#061D43]/80 border border-white/10 p-3.5">
          <div className="text-[11px] font-medium text-[#C7DCFF]">
            {lang === 'hi' ? 'आज पूर्ण अध्ययन' : 'Completed Today'}
          </div>
          <div className="mt-1 text-xl font-extrabold text-[#22B573] tabular-nums">
            {completedHours}h
          </div>
          <div className="text-[10px] text-[#C7DCFF]/80">
            {completedStudyMinutes} min today
          </div>
        </div>
      </div>

      {/* Preparation Progress Bar */}
      <div className="space-y-1.5">
        <div className="flex justify-between text-[11px] font-semibold text-[#C7DCFF]">
          <span>{lang === 'hi' ? 'समग्र तैयारी प्रगति' : 'Preparation Progress'}</span>
          <span className="text-[#FFFFFF]">{prepPercent}% Completed</span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-[#061D43] overflow-hidden border border-white/10">
          <div
            className="h-full rounded-full bg-[#22B573] transition-all duration-500"
            style={{ width: `${Math.min(100, Math.max(0, prepPercent))}%` }}
          />
        </div>
      </div>

      {/* Inline Exam Configuration Form */}
      {editing && (
        <form
          onSubmit={(e) => void handleSaveTarget(e)}
          className="rounded-xl border border-white/20 bg-[#061D43] p-4 space-y-3 text-xs"
        >
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#FF9418]">
              {lang === 'hi' ? 'लक्ष्य परीक्षा अपडेट करें' : 'Configure Target Examination'}
            </span>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-lg p-1 text-[#C7DCFF] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {error && (
            <div className="rounded-lg bg-rose-500/20 px-3 py-1.5 text-rose-200">
              {error}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-[#C7DCFF] mb-1">
                {lang === 'hi' ? 'परीक्षा का नाम' : 'Examination Name'}
              </label>
              <input
                type="text"
                required
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                placeholder="e.g. NEET UG 2027 / JEE Main"
                className="w-full rounded-xl border border-white/20 bg-[#082B63] px-3 py-2 text-white focus:border-[#FF9418] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#C7DCFF] mb-1">
                {lang === 'hi' ? 'परीक्षा तिथि' : 'Examination Date'}
              </label>
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full rounded-xl border border-white/20 bg-[#082B63] px-3 py-2 text-white focus:border-[#FF9418] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#C7DCFF] mb-1">
                {lang === 'hi' ? 'श्रेणी' : 'Category'}
              </label>
              <select
                value={goalCategory}
                onChange={(e) =>
                  setGoalCategory(
                    e.target.value as 'SCHOOL' | 'COLLEGE' | 'COMPETITIVE' | 'PROFESSIONAL',
                  )
                }
                className="w-full rounded-xl border border-white/20 bg-[#082B63] px-3 py-2 text-white focus:border-[#FF9418] focus:outline-none"
              >
                <option value="SCHOOL">School (Classes 1–12)</option>
                <option value="COLLEGE">College / University</option>
                <option value="COMPETITIVE">Competitive (NEET/JEE/UPSC/GATE)</option>
                <option value="PROFESSIONAL">Skill / Professional</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#C7DCFF] mb-1">
                {lang === 'hi' ? 'दैनिक लक्ष्य (मिनट)' : 'Daily Target (Minutes)'}
              </label>
              <input
                type="number"
                min={15}
                max={720}
                value={dailyMinsInput}
                onChange={(e) => setDailyMinsInput(e.target.value)}
                className="w-full rounded-xl border border-white/20 bg-[#082B63] px-3 py-2 text-white focus:border-[#FF9418] focus:outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-xl border border-white/20 px-3 py-1.5 text-[#C7DCFF] hover:text-white cursor-pointer"
            >
              {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#FF9418] px-4 py-1.5 font-bold text-[#061D43] hover:opacity-95 disabled:opacity-60 cursor-pointer"
            >
              {saving
                ? lang === 'hi'
                  ? 'सहेजा जा रहा है...'
                  : 'Saving...'
                : lang === 'hi'
                  ? 'लक्ष्य सहेजें'
                  : 'Save Countdown'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
