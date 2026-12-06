import type {
  ExamCategory,
  LearningGoalDTO,
  PreferredStudySlot,
} from '@universal-ai-learning/shared';
import { Save } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { PlannerWorkspaceShell } from '../../components/PlannerWorkspaceShell';
import { usePageMeta } from '../../hooks/usePageMeta';
import { plannerApi } from '../../lib/plannerApi';

const WEEKDAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];

export function PlannerGoalsPage() {
  usePageMeta(
    'Study Goal & Availability Setup',
    'Configure examination targets, completed/pending syllabus chapters, daily study hours & holidays.',
  );

  const [goals, setGoals] = useState<LearningGoalDTO[]>([]);
  const [goalCategory, setGoalCategory] = useState<ExamCategory>('COMPETITIVE');
  const [educationLevel, setEducationLevel] = useState('Class 12 / Undergraduate');
  const [courseOrDegree, setCourseOrDegree] = useState('JEE Main / B.Tech');
  const [targetTitle, setTargetTitle] = useState('');
  const [examDate, setExamDate] = useState('');
  const [targetScore, setTargetScore] = useState('');
  const [subjectsText, setSubjectsText] = useState('Physics, Chemistry, Mathematics');
  const [pendingChaptersText, setPendingChaptersText] = useState('');
  const [completedChaptersText, setCompletedChaptersText] = useState('');
  const [weakSubjectsText, setWeakSubjectsText] = useState('');
  const [skillTagsText, setSkillTagsText] = useState('');

  const [dailyHours, setDailyHours] = useState(3);
  const [preferredSlot, setPreferredSlot] = useState<PreferredStudySlot>('EVENING');
  const [weeklyHolidays, setWeeklyHolidays] = useState<string[]>(['SUNDAY']);
  const [unavailableDatesText, setUnavailableDatesText] = useState('');

  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([plannerApi.listGoals(), plannerApi.getAvailability()])
      .then(([gRes, aRes]) => {
        setGoals(gRes.goals);
        const active = gRes.goals[0];
        if (active) {
          setGoalCategory(active.goalCategory);
          setEducationLevel(active.educationLevel);
          setCourseOrDegree(active.courseOrDegree);
          setTargetTitle(active.targetTitle);
          setExamDate(active.examDate ?? '');
          setTargetScore(active.targetScore ?? '');
          setSubjectsText(active.subjects.join(', '));
          setPendingChaptersText(active.pendingChapters.join(', '));
          setCompletedChaptersText(active.completedChapters.join(', '));
          setWeakSubjectsText(active.weakSubjects.join(', '));
          setSkillTagsText(active.skillTags.join(', '));
        }
        if (aRes.availability) {
          setDailyHours(aRes.availability.dailyStudyHours);
          setPreferredSlot(aRes.availability.preferredSlot);
          setWeeklyHolidays(aRes.availability.weeklyHolidays);
          setUnavailableDatesText(aRes.availability.unavailableDates.join(', '));
        }
      })
      .catch(() => undefined);
  }, []);

  const splitCsv = (val: string) =>
    val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  async function handleSaveGoal(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedNotice(null);
    try {
      await plannerApi.saveGoal({
        goalCategory,
        educationLevel,
        courseOrDegree,
        targetTitle: targetTitle.trim() || `${courseOrDegree} Study Goal`,
        examDate: examDate || null,
        targetScore: targetScore || null,
        subjects: splitCsv(subjectsText),
        completedChapters: splitCsv(completedChaptersText),
        pendingChapters: splitCsv(pendingChaptersText),
        weakSubjects: splitCsv(weakSubjectsText),
        skillTags: splitCsv(skillTagsText),
      });
      const updated = await plannerApi.listGoals();
      setGoals(updated.goals);
      setSavedNotice('Learning goal saved and synced to Syllabus Tracker.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save learning goal.');
    }
  }

  async function handleSaveAvailability(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedNotice(null);
    try {
      await plannerApi.saveAvailability({
        dailyStudyHours: dailyHours,
        preferredSlot,
        weeklyHolidays,
        unavailableDates: splitCsv(unavailableDatesText),
      });
      setSavedNotice('Daily study availability & holidays updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save availability.');
    }
  }

  return (
    <PlannerWorkspaceShell
      title="Smart Study Goal & Availability Setup"
      subtitle="Personalise targets across school, college, competitive exams, and professional skills without overloading your daily schedule."
    >
      {savedNotice && (
        <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-xs text-emerald-200">
          {savedNotice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-2.5 text-xs text-red-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
        <form
          onSubmit={handleSaveGoal}
          className="lg:col-span-7 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-3"
        >
          <h2 className="text-base font-bold text-white">Study Goal &amp; Syllabus Baseline</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[#C5D7FF]">Track Category</span>
              <select
                value={goalCategory}
                onChange={(e) => setGoalCategory(e.target.value as ExamCategory)}
                className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
              >
                <option value="SCHOOL">School</option>
                <option value="COLLEGE">College</option>
                <option value="COMPETITIVE">Competitive Exam</option>
                <option value="PROFESSIONAL">Professional Learning</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[#C5D7FF]">Education Level</span>
              <input
                type="text"
                value={educationLevel}
                onChange={(e) => setEducationLevel(e.target.value)}
                className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#C5D7FF]">Course / Exam / Degree</span>
              <input
                type="text"
                value={courseOrDegree}
                onChange={(e) => setCourseOrDegree(e.target.value)}
                className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#C5D7FF]">Goal Title</span>
              <input
                type="text"
                value={targetTitle}
                onChange={(e) => setTargetTitle(e.target.value)}
                placeholder="e.g., Crack JEE Main Session 1"
                required
                className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#C5D7FF]">Target Exam Date</span>
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#C5D7FF]">Target Score / Goal</span>
              <input
                type="text"
                value={targetScore}
                onChange={(e) => setTargetScore(e.target.value)}
                placeholder="e.g., 240/300 or AWS Certified"
                className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[#C5D7FF]">Subjects (comma-separated)</span>
            <input
              type="text"
              value={subjectsText}
              onChange={(e) => setSubjectsText(e.target.value)}
              className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[#C5D7FF]">Pending Chapters (comma-separated)</span>
            <input
              type="text"
              value={pendingChaptersText}
              onChange={(e) => setPendingChaptersText(e.target.value)}
              placeholder="Electromagnetic Induction, Organic Synthesis, Definite Integrals"
              className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[#C5D7FF]">Completed Chapters &amp; Weak Subjects</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={completedChaptersText}
                onChange={(e) => setCompletedChaptersText(e.target.value)}
                placeholder="Completed chapters..."
                className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
              />
              <input
                type="text"
                value={weakSubjectsText}
                onChange={(e) => setWeakSubjectsText(e.target.value)}
                placeholder="Weak subjects..."
                className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
              />
            </div>
          </label>
          <label className="block space-y-1">
            <span className="text-[#C5D7FF]">Skill Tags (reused in Part 10 Professional Learning)</span>
            <input
              type="text"
              value={skillTagsText}
              onChange={(e) => setSkillTagsText(e.target.value)}
              placeholder="Data Structures, Cloud Architecture, Problem Solving"
              className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
            />
          </label>

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 font-semibold text-white cursor-pointer"
          >
            <Save className="h-4 w-4" />
            Save Study Goal
          </button>
        </form>

        <form
          onSubmit={handleSaveAvailability}
          className="lg:col-span-5 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-white">Study Hours &amp; Holiday Availability</h2>
          <label className="block space-y-1">
            <span className="text-[#C5D7FF]">Daily Available Study Hours ({dailyHours}h = {Math.round(dailyHours * 60)} mins/day)</span>
            <input
              type="number"
              step={0.5}
              min={0.5}
              max={16}
              value={dailyHours}
              onChange={(e) => setDailyHours(Number(e.target.value))}
              className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[#C5D7FF]">Preferred Study Window</span>
            <select
              value={preferredSlot}
              onChange={(e) => setPreferredSlot(e.target.value as PreferredStudySlot)}
              className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
            >
              <option value="MORNING">Morning</option>
              <option value="AFTERNOON">Afternoon</option>
              <option value="EVENING">Evening</option>
              <option value="NIGHT">Night</option>
              <option value="FLEXIBLE">Flexible</option>
            </select>
          </label>
          <div className="space-y-1.5">
            <span className="text-[#C5D7FF]">Weekly Holidays (Off-Days)</span>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAYS.map((day) => {
                const active = weeklyHolidays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() =>
                      setWeeklyHolidays((prev) =>
                        prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
                      )
                    }
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                      active ? 'bg-[#3B82F6] text-white' : 'bg-[#071B45] text-[#C5D7FF]'
                    }`}
                  >
                    {day.slice(0, 3)}
                  </button>
                );
              })}
            </div>
          </div>
          <label className="block space-y-1">
            <span className="text-[#C5D7FF]">Specific Unavailable Dates (YYYY-MM-DD, CSV)</span>
            <input
              type="text"
              value={unavailableDatesText}
              onChange={(e) => setUnavailableDatesText(e.target.value)}
              placeholder="2026-12-25, 2027-01-01"
              className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-white"
            />
          </label>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 font-semibold text-white cursor-pointer"
          >
            <Save className="h-4 w-4" />
            Save Availability
          </button>

          {goals.length > 0 && (
            <div className="border-t border-[#C5D7FF]/15 pt-3 text-[11px] text-[#C5D7FF]">
              Active Goal: <strong className="text-white">{goals[0].targetTitle}</strong>
            </div>
          )}
        </form>
      </div>
    </PlannerWorkspaceShell>
  );
}
