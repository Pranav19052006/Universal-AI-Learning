import {
  LearnerCategory,
  type LearningGoalDTO,
  type LearningPreferences,
  type StudySessionDTO,
} from '@universal-ai-learning/shared';
import {
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  LogIn,
  LogOut,
  ShieldCheck,
  Upload,
  User as UserIcon,
} from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { API_BASE_URL, ApiClientError, apiRequest } from '../lib/apiClient';
import { authApi } from '../services/api/auth.api';
import {
  exportStudyBackupJson,
  importStudyBackupJson,
  loadStudyTracker,
} from '../lib/localStudyTracker';
import { plannerApi } from '../lib/plannerApi';
import { studyTrackerApi } from '../lib/studyTrackerApi';

const SERVER_ORIGIN = API_BASE_URL.replace(/\/api\/v1$/, '');

export function ProfilePage() {
  const {
    user,
    profile,
    deviceId,
    isSignedInAccount,
    updateProfile,
    refreshProfile,
    logoutAccount,
  } = useAuth();
  const { setLanguage } = useLanguage();
  const [otpInput, setOtpInput] = useState('');
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [fullName, setFullName] = useState(profile?.fullName ?? 'Guest Learner');
  const [preferredLanguage, setPreferredLanguage] = useState(
    profile?.preferredLanguage ?? 'English',
  );
  const [educationLevel, setEducationLevel] = useState(
    profile?.educationLevel ?? '',
  );
  const [institution, setInstitution] = useState(profile?.institution ?? '');
  const [interestsInput, setInterestsInput] = useState(
    profile?.learningInterests.join(', ') ?? '',
  );
  const [learnerCategory, setLearnerCategory] = useState<string>(
    profile?.learnerCategory ?? '',
  );
  const [targetExamName, setTargetExamName] = useState(
    profile?.targetExamName ?? '',
  );
  const [targetExamDate, setTargetExamDate] = useState('');
  const [activeGoal, setActiveGoal] = useState<LearningGoalDTO | null>(null);
  const [studyGoals, setStudyGoals] = useState(profile?.studyGoals ?? '');
  const [dailyStudyMinutes, setDailyStudyMinutes] = useState(
    String(profile?.dailyStudyMinutes ?? 60),
  );
  const [preferredPace, setPreferredPace] = useState<
    LearningPreferences['preferredPace']
  >(profile?.learningPreferences.preferredPace ?? 'BALANCED');
  const [preferredMode, setPreferredMode] = useState<
    LearningPreferences['preferredMode']
  >(profile?.learningPreferences.preferredMode ?? 'MIXED');
  const [dailyReminderEnabled, setDailyReminderEnabled] = useState(
    profile?.learningPreferences.dailyReminderEnabled ?? true,
  );
  const [bio, setBio] = useState(profile?.bio ?? '');

  const [sessions, setSessions] = useState<StudySessionDTO[]>([]);
  const [trackerLogs, setTrackerLogs] = useState(() => loadStudyTracker().dailyActivities);

  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarMessage, setAvatarMessage] = useState<string | null>(null);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.fullName);
    setPreferredLanguage(profile.preferredLanguage);
    setEducationLevel(profile.educationLevel ?? '');
    setInstitution(profile.institution ?? '');
    setInterestsInput(profile.learningInterests.join(', '));
    setLearnerCategory(profile.learnerCategory ?? '');
    setTargetExamName(profile.targetExamName ?? '');
    setStudyGoals(profile.studyGoals ?? '');
    setDailyStudyMinutes(String(profile.dailyStudyMinutes));
    setPreferredPace(profile.learningPreferences.preferredPace);
    setPreferredMode(profile.learningPreferences.preferredMode);
    setDailyReminderEnabled(profile.learningPreferences.dailyReminderEnabled);
    setBio(profile.bio ?? '');
  }, [profile]);

  useEffect(() => {
    void plannerApi
      .listGoals()
      .then((res) => {
        const g = res.goals[0] ?? null;
        setActiveGoal(g);
        if (g?.examDate) setTargetExamDate(g.examDate);
        if (g?.targetTitle && !targetExamName) setTargetExamName(g.targetTitle);
      })
      .catch(() => {});

    void plannerApi
      .listSessions()
      .then((res) => setSessions(res.sessions))
      .catch(() => setSessions([]));

    void studyTrackerApi
      .fetchSnapshot()
      .then((snap) => setTrackerLogs(snap.trackerState.dailyActivities))
      .catch(() => {});
  }, []);

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setProfileMessage(null);
    setProfileError(null);
    setSavingProfile(true);
    try {
      const parsedInterests = interestsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const mins = Math.max(10, Number(dailyStudyMinutes) || 60);

      await updateProfile({
        fullName: fullName.trim(),
        preferredLanguage: preferredLanguage.trim(),
        educationLevel: educationLevel.trim() || null,
        institution: institution.trim() || null,
        learningInterests: parsedInterests,
        learnerCategory: (learnerCategory || null) as LearnerCategory | null,
        targetExamName: targetExamName.trim() || null,
        studyGoals: studyGoals.trim() || null,
        dailyStudyMinutes: mins,
        learningPreferences: {
          preferredPace,
          preferredMode,
          dailyReminderEnabled,
        },
        bio: bio.trim() || null,
      });

      if (preferredLanguage.toLowerCase() === 'hindi') {
        await setLanguage('hi');
      } else if (preferredLanguage.toLowerCase() === 'english') {
        await setLanguage('en');
      }

      if (targetExamName.trim() || targetExamDate) {
        const goalCat =
          learnerCategory === LearnerCategory.SCHOOL ||
          learnerCategory === LearnerCategory.COLLEGE ||
          learnerCategory === LearnerCategory.PROFESSIONAL
            ? learnerCategory
            : 'COMPETITIVE';
        const savedGoal = await plannerApi.saveGoal({
          goalId: activeGoal?.id ?? null,
          goalCategory: goalCat,
          educationLevel: educationLevel.trim() || 'Student',
          courseOrDegree: targetExamName.trim() || 'Study Target',
          targetTitle: targetExamName.trim() || activeGoal?.targetTitle || 'Target Examination',
          examDate: targetExamDate || null,
          subjects: activeGoal?.subjects.length ? activeGoal.subjects : ['Core Topics'],
        });
        setActiveGoal(savedGoal.goal);
      }

      setProfileMessage('Profile, target examination date, and preferences saved.');
    } catch (err) {
      setProfileError(
        err instanceof ApiClientError ? err.message : 'Unable to save profile',
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleAvatarChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarMessage(null);
    setProfileError(null);
    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      await apiRequest('/users/me/profile-image', {
        method: 'POST',
        body: formData,
      });
      await refreshProfile();
      setAvatarMessage('Profile photo updated.');
    } catch (err) {
      setProfileError(
        err instanceof ApiClientError ? err.message : 'Image upload failed',
      );
    } finally {
      setUploadingAvatar(false);
    }
  }

  function handleDownloadBackup() {
    setBackupError(null);
    const json = exportStudyBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `universal-ai-learning-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMessage('Downloaded your local study backup JSON file.');
  }

  async function handleRestoreBackupFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBackupError(null);
    setBackupMessage(null);
    try {
      const text = await file.text();
      importStudyBackupJson(text);
      setBackupMessage('Restored local study progress, streaks, and mistake notebook from backup.');
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Invalid backup file.');
    }
  }

  const avatarSrc = profile?.avatarUrl
    ? profile.avatarUrl.startsWith('http')
      ? profile.avatarUrl
      : `${SERVER_ORIGIN}${profile.avatarUrl}`
    : null;

  return (
    <AppShell
      surface="light"
      title="Student Profile"
      subtitle="Manage your photo, school/college, selected examination & target date, preferred language, daily goal, and study history."
    >
      <section className="rounded-3xl bg-gradient-to-r from-[#00205C] to-[#1A6290] p-6 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="relative h-20 w-20 rounded-full bg-[#00205C] border-2 border-[#F98F08] overflow-hidden flex items-center justify-center shrink-0">
            {avatarSrc ? (
              <img src={avatarSrc} alt="Profile avatar" className="h-full w-full object-cover" />
            ) : (
              <UserIcon className="h-8 w-8 text-[#C7DCFF]" />
            )}
          </div>
          <div>
            <h2 className="text-xl font-extrabold">{profile?.fullName ?? 'Guest Learner'}</h2>
            <p className="text-xs text-[#C7DCFF] mt-0.5">
              {profile?.educationLevel || 'Learner'} •{' '}
              {profile?.institution || 'Add school / college below'}
            </p>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[#F98F08] font-bold">
                {targetExamName || 'No target exam selected'}
              </span>
              {targetExamDate && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[#C7DCFF]">
                  <Calendar className="h-3 w-3" />
                  {targetExamDate}
                </span>
              )}
              <span className="rounded-full bg-black/25 px-2.5 py-0.5 text-[#C7DCFF] font-mono">
                Workspace: {deviceId.slice(0, 12)}…
              </span>
            </div>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 rounded-xl bg-[#F98F08] px-4 py-2.5 text-sm font-extrabold text-[#00205C] hover:bg-[#fb9f2b] cursor-pointer self-start sm:self-center">
          {uploadingAvatar ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Camera className="h-4 w-4" />
          )}
          <span>{uploadingAvatar ? 'Uploading...' : 'Upload Photo'}</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleAvatarChange}
            className="hidden"
          />
        </label>
      </section>

      {avatarMessage && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
          {avatarMessage}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-2 rounded-3xl border border-slate-200 bg-white text-[#00205C] p-6 sm:p-8 shadow-sm space-y-5"
        >
          <h3 className="text-lg font-extrabold border-b border-slate-200 pb-3">
            Profile &amp; Target Examination Settings
          </h3>

          {profileMessage && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{profileMessage}</span>
            </div>
          )}

          {profileError && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {profileError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold mb-1">Full Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1">Preferred Language</label>
              <select
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white"
              >
                <option value="English">English</option>
                <option value="Hindi">Hindi</option>
                <option value="Tamil">Tamil</option>
                <option value="Telugu">Telugu</option>
                <option value="Bengali">Bengali</option>
                <option value="Marathi">Marathi</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1">Learner Category</label>
              <select
                value={learnerCategory}
                onChange={(e) => setLearnerCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white"
              >
                <option value="">Select category</option>
                <option value={LearnerCategory.SCHOOL}>School</option>
                <option value={LearnerCategory.COLLEGE}>College</option>
                <option value={LearnerCategory.COMPETITIVE}>Competitive Examination</option>
                <option value={LearnerCategory.PROFESSIONAL}>Professional</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1">Education Level</label>
              <input
                type="text"
                value={educationLevel}
                onChange={(e) => setEducationLevel(e.target.value)}
                placeholder="e.g., Class 12, B.Tech Year 3"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1">School / College</label>
              <input
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="School, University, or Institute"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1">Selected Examination</label>
              <input
                type="text"
                value={targetExamName}
                onChange={(e) => setTargetExamName(e.target.value)}
                placeholder="e.g., JEE Main, NEET UG, UPSC, GATE"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1">Target Examination Date</label>
              <input
                type="date"
                value={targetExamDate}
                onChange={(e) => setTargetExamDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1">
                Daily Study Goal (Minutes)
              </label>
              <input
                type="number"
                min={10}
                max={960}
                value={dailyStudyMinutes}
                onChange={(e) => setDailyStudyMinutes(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1">Study Pace</label>
              <select
                value={preferredPace}
                onChange={(e) =>
                  setPreferredPace(e.target.value as LearningPreferences['preferredPace'])
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white"
              >
                <option value="RELAXED">Relaxed</option>
                <option value="BALANCED">Balanced</option>
                <option value="INTENSIVE">Intensive</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1">Learning Style</label>
              <select
                value={preferredMode}
                onChange={(e) =>
                  setPreferredMode(e.target.value as LearningPreferences['preferredMode'])
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white"
              >
                <option value="CONCEPT_FIRST">Concept First</option>
                <option value="PRACTICE_FIRST">Practice First</option>
                <option value="MIXED">Mixed</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={dailyReminderEnabled}
              onChange={(e) => setDailyReminderEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            <span>Enable daily study reminders</span>
          </label>

          <div>
            <label className="block text-sm font-semibold mb-1">
              Learning Interests (comma separated)
            </label>
            <input
              type="text"
              value={interestsInput}
              onChange={(e) => setInterestsInput(e.target.value)}
              placeholder="e.g., Physics, Organic Chemistry, Coding"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold mb-1">Study Goals</label>
            <textarea
              rows={2}
              value={studyGoals}
              onChange={(e) => setStudyGoals(e.target.value)}
              placeholder="Describe your target score, rank, or milestone"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold mb-1">Bio</label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Short learner introduction"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="rounded-xl bg-[#00205C] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#1A6290] disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer"
          >
            {savingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Profile Changes
          </button>
        </form>

        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-200 bg-white text-[#00205C] p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#1A6290]" />
                <h3 className="text-base font-extrabold">Account &amp; Sync</h3>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  isSignedInAccount
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-slate-100 text-[#1A6290]'
                }`}
              >
                {isSignedInAccount ? 'Signed In' : 'Guest Workspace'}
              </span>
            </div>

            {authNotice && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800">
                {authNotice}
              </div>
            )}
            {authError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                {authError}
              </div>
            )}

            {isSignedInAccount ? (
              <div className="space-y-3 text-xs">
                <div>
                  <div className="font-bold text-[#00205C]">
                    {user.email ?? 'No email linked'}
                  </div>
                  <div className="text-[11px] text-[#1A6290]">
                    Email: {user.emailVerified ? 'Verified' : 'Pending'} · Mobile:{' '}
                    {user.mobileVerified ? 'Verified' : 'Pending'}
                  </div>
                </div>
                {!user.mobileVerified && user.mobileNumber && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        setAuthError(null);
                        try {
                          const r = await authApi.sendOtp({});
                          setAuthNotice(
                            r.devOtpPreview
                              ? `Dev OTP sent (SMS disabled): ${r.devOtpPreview}`
                              : 'Verification OTP sent to your mobile number.',
                          );
                        } catch (err) {
                          setAuthError(
                            err instanceof ApiClientError ? err.message : 'Failed to send OTP.',
                          );
                        }
                      }}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 font-semibold hover:border-[#1A6290] cursor-pointer"
                    >
                      Send OTP
                    </button>
                    <input
                      type="text"
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value)}
                      placeholder="Enter OTP"
                      className="w-24 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        setAuthError(null);
                        try {
                          const r = await authApi.verifyOtp({ otp: otpInput.trim() });
                          setAuthNotice(r.message);
                          setOtpInput('');
                          await refreshProfile();
                        } catch (err) {
                          setAuthError(
                            err instanceof ApiClientError ? err.message : 'Invalid OTP.',
                          );
                        }
                      }}
                      className="rounded-lg bg-[#287747] px-2.5 py-1.5 font-semibold text-white cursor-pointer"
                    >
                      Verify
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => void logoutAccount()}
                  className="w-full rounded-xl border border-rose-200 bg-rose-50 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out of Account
                </button>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <p className="text-[#1A6290]">
                  Sign in or create an account to sync your study workspace across desktop and mobile.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    className="rounded-xl bg-[#00205C] py-2 text-center font-bold text-white hover:bg-[#1A6290] inline-flex items-center justify-center gap-1.5"
                  >
                    <LogIn className="h-3.5 w-3.5 text-[#F98F08]" />
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    className="rounded-xl border border-slate-300 bg-[#F4F7FC] py-2 text-center font-bold text-[#00205C] hover:border-[#1A6290]"
                  >
                    Register
                  </Link>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white text-[#00205C] p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <ShieldCheck className="h-5 w-5 text-[#287747]" />
              <h3 className="text-base font-extrabold">Device Privacy &amp; Backup</h3>
            </div>
            <p className="text-xs text-[#1A6290] leading-relaxed">
              Your learning progress is saved privately in your study workspace. Export or restore a backup anytime.
            </p>
            {backupMessage && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800">
                {backupMessage}
              </div>
            )}
            {backupError && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
                {backupError}
              </div>
            )}
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="w-full rounded-xl bg-[#1A6290] py-2.5 text-sm font-bold text-white hover:bg-[#00205C] inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              Export Study Backup (.JSON)
            </button>
            <label className="w-full rounded-xl border border-slate-300 bg-[#F4F7FC] py-2.5 text-sm font-bold text-[#00205C] hover:border-[#1A6290] inline-flex items-center justify-center gap-2 cursor-pointer">
              <Upload className="h-4 w-4 text-[#1A6290]" />
              Import / Restore Backup (.JSON)
              <input
                type="file"
                accept="application/json,.json"
                onChange={(e) => void handleRestoreBackupFile(e)}
                className="hidden"
              />
            </label>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white text-[#00205C] p-6 shadow-sm space-y-3">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <Clock className="h-5 w-5 text-[#F98F08]" />
              <h3 className="text-base font-extrabold">Recent Study History</h3>
            </div>
            {sessions.length === 0 && trackerLogs.length === 0 ? (
              <p className="text-xs text-[#1A6290]">
                No study sessions recorded yet. Start a lecture timer or log topics in Study Tracker.
              </p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1 text-xs">
                {sessions.slice(0, 6).map((s) => (
                  <div
                    key={s.id}
                    className="rounded-xl border border-slate-200 bg-[#F4F7FC] px-3 py-2"
                  >
                    <div className="font-bold text-[#00205C] truncate">{s.topicTitle}</div>
                    <div className="text-[11px] text-[#1A6290]">
                      {s.subjectName} • {s.durationMinutes} min • {s.startedAt.slice(0, 10)}
                    </div>
                  </div>
                ))}
                {trackerLogs.slice(-5).reverse().map((l) => (
                  <div
                    key={l.date}
                    className="rounded-xl border border-slate-200 bg-[#F4F7FC] px-3 py-2"
                  >
                    <div className="font-bold text-[#00205C]">
                      {l.date} • {l.studyMinutes} mins
                    </div>
                    <div className="text-[11px] text-[#1A6290] truncate">
                      {l.topicsStudied.join(', ') || 'Daily log'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
