import { BRAND_IDENTITY, LearnerCategory } from '@universal-ai-learning/shared';
import { Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandLogoPlaceholder } from '../components/BrandLogoPlaceholder';
import { useAuth } from '../context/AuthContext';
import { ApiClientError } from '../lib/apiClient';

export function OnboardingPage() {
  const { profile, updateProfile } = useAuth();
  const navigate = useNavigate();

  const [learnerCategory, setLearnerCategory] = useState<LearnerCategory>(
    profile?.learnerCategory ?? LearnerCategory.COMPETITIVE,
  );
  const [targetExamName, setTargetExamName] = useState(
    profile?.targetExamName ?? '',
  );
  const [dailyStudyMinutes, setDailyStudyMinutes] = useState(
    String(profile?.dailyStudyMinutes ?? 90),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleComplete(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await updateProfile({
        learnerCategory,
        targetExamName: targetExamName.trim() || null,
        dailyStudyMinutes: Math.max(15, Number(dailyStudyMinutes) || 90),
        onboardingCompleted: true,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to save setup');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#071B45] text-white flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl bg-white text-[#071B45] p-6 sm:p-8 shadow-2xl space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BrandLogoPlaceholder size="sm" />
            <div>
              <div className="text-sm font-bold text-[#00205C]">
                {BRAND_IDENTITY.brandMarkTitle}
              </div>
              <div className="text-xs font-medium text-[#1A6290]">
                {BRAND_IDENTITY.poweredByProduct}
              </div>
            </div>
          </div>
          <Link to="/dashboard" className="text-xs font-semibold text-[#3B82F6] hover:underline">
            Back to Dashboard
          </Link>
        </div>

        <div>
          <h1 className="text-xl font-bold">Personalize Your Study Track</h1>
          <p className="text-xs text-[#102C5C] mt-1">
            Saved locally on this device with private workspace isolation. No account needed.
          </p>
        </div>

        <form onSubmit={handleComplete} className="space-y-4">
          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[#071B45] mb-1.5">
              Learner Category
            </label>
            <select
              value={learnerCategory}
              onChange={(e) => setLearnerCategory(e.target.value as LearnerCategory)}
              className="w-full rounded-xl border border-[#C5D7FF] bg-white px-3.5 py-2.5 text-sm text-[#071B45]"
            >
              <option value={LearnerCategory.SCHOOL}>School</option>
              <option value={LearnerCategory.COLLEGE}>College</option>
              <option value={LearnerCategory.COMPETITIVE}>Competitive Exam</option>
              <option value={LearnerCategory.PROFESSIONAL}>Professional</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#071B45] mb-1.5">
              Target Examination / Goal
            </label>
            <input
              type="text"
              value={targetExamName}
              onChange={(e) => setTargetExamName(e.target.value)}
              placeholder="e.g., JEE Main, NEET UG, Class 12 Boards"
              className="w-full rounded-xl border border-[#C5D7FF] bg-white px-3.5 py-2.5 text-sm text-[#071B45]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#071B45] mb-1.5">
              Daily Study Commitment (minutes)
            </label>
            <input
              type="number"
              min={15}
              max={720}
              value={dailyStudyMinutes}
              onChange={(e) => setDailyStudyMinutes(e.target.value)}
              className="w-full rounded-xl border border-[#C5D7FF] bg-white px-3.5 py-2.5 text-sm text-[#071B45]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-[#3B82F6] py-3 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Track &amp; Open Dashboard
          </button>
        </form>
      </div>
    </div>
  );
}
