import { BRAND_IDENTITY, PASSWORD_POLICY } from '@universal-ai-learning/shared';
import { ArrowRight, Loader2, Sparkles, UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandLogoPlaceholder } from '../../components/BrandLogoPlaceholder';
import { useAuth } from '../../context/AuthContext';
import { usePageMeta } from '../../hooks/usePageMeta';
import { ApiClientError } from '../../services/api/client';

export function RegisterPage() {
  usePageMeta(
    'Create Account — VIDYA × VIGYAN',
    'Register a UNIVERSAL AI LEARNING account to persist your study goals, lectures, question bank, and exam analytics.',
  );

  const navigate = useNavigate();
  const { registerAccount } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [mobileNumber, setMobileNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError('Password and Confirm Password must match.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await registerAccount({
        fullName: fullName.trim(),
        email: email.trim(),
        countryCode: countryCode.trim(),
        mobileNumber: mobileNumber.replace(/\D/g, ''),
        password,
        confirmPassword,
        acceptTerms,
        platform: 'WEB',
      });
      navigate(res.redirectTo === 'ONBOARDING' ? '/onboarding' : '/dashboard');
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Registration failed. Please check your details.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#00205C] text-[#FDFDFD] flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-lg space-y-6">
        <div className="text-center space-y-2.5">
          <div className="flex justify-center">
            <BrandLogoPlaceholder size="md" />
          </div>
          <h1 className="text-xl font-extrabold tracking-wide text-[#FDFDFD]">
            {BRAND_IDENTITY.brandMarkTitle}
          </h1>
          <p className="text-xs font-semibold text-[#F98F08]">
            {BRAND_IDENTITY.poweredByProduct}
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-3xl bg-[#FDFDFD] text-[#00205C] p-6 sm:p-8 shadow-2xl border border-[#1A6290]/30 space-y-4"
        >
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-[#1A6290]" />
            Create Your Learning Account
          </h2>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <label className="block space-y-1 text-xs font-semibold text-[#00205C]">
            <span>Full Name</span>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Aarav Sharma"
              className="w-full rounded-xl border border-slate-300 bg-[#F4F7FC] px-3.5 py-2 text-sm text-[#00205C]"
            />
          </label>

          <label className="block space-y-1 text-xs font-semibold text-[#00205C]">
            <span>Email Address</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@example.com"
              className="w-full rounded-xl border border-slate-300 bg-[#F4F7FC] px-3.5 py-2 text-sm text-[#00205C]"
            />
          </label>

          <div className="grid grid-cols-3 gap-2">
            <label className="block space-y-1 text-xs font-semibold text-[#00205C]">
              <span>Code</span>
              <input
                type="text"
                required
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-[#F4F7FC] px-3 py-2 text-sm text-[#00205C]"
              />
            </label>
            <label className="col-span-2 block space-y-1 text-xs font-semibold text-[#00205C]">
              <span>Mobile Number</span>
              <input
                type="tel"
                required
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                placeholder="9876543210"
                className="w-full rounded-xl border border-slate-300 bg-[#F4F7FC] px-3.5 py-2 text-sm text-[#00205C]"
              />
            </label>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block space-y-1 text-xs font-semibold text-[#00205C]">
              <span>Password</span>
              <input
                type="password"
                required
                minLength={PASSWORD_POLICY.minLength}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-[#F4F7FC] px-3.5 py-2 text-sm text-[#00205C]"
              />
            </label>
            <label className="block space-y-1 text-xs font-semibold text-[#00205C]">
              <span>Confirm Password</span>
              <input
                type="password"
                required
                minLength={PASSWORD_POLICY.minLength}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-[#F4F7FC] px-3.5 py-2 text-sm text-[#00205C]"
              />
            </label>
          </div>
          <p className="text-[11px] text-[#1A6290]">{PASSWORD_POLICY.rulesDescription}</p>

          <label className="flex items-start gap-2 text-xs text-[#00205C]">
            <input
              type="checkbox"
              required
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              className="mt-0.5 rounded border-slate-300"
            />
            <span>
              I accept the{' '}
              <Link to="/terms" className="text-[#1A6290] font-semibold underline">
                Terms
              </Link>{' '}
              and{' '}
              <Link to="/privacy-policy" className="text-[#1A6290] font-semibold underline">
                Privacy Policy
              </Link>
              .
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-[#00205C] hover:bg-[#1A6290] py-2.5 text-sm font-bold text-white transition inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Creating Account...
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4 text-[#F98F08]" />
                Create Account
              </>
            )}
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 text-xs">
            <Link to="/login" className="font-bold text-[#1A6290] hover:underline">
              Already have an account? Sign In
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1 font-bold text-[#287747] hover:underline"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Skip to Workspace
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
