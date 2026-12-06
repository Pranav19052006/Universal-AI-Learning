import { BRAND_IDENTITY } from '@universal-ai-learning/shared';
import { ArrowRight, KeyRound, Loader2, LogIn, Sparkles } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandLogoPlaceholder } from '../../components/BrandLogoPlaceholder';
import { useAuth } from '../../context/AuthContext';
import { usePageMeta } from '../../hooks/usePageMeta';
import { ApiClientError } from '../../services/api/client';

export function LoginPage() {
  usePageMeta(
    'Sign In — VIDYA × VIGYAN',
    'Sign in to your UNIVERSAL AI LEARNING account to sync study plans, lectures, AI notes, and tests across devices.',
  );

  const navigate = useNavigate();
  const { loginWithAccount } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await loginWithAccount({
        identifier: identifier.trim(),
        password,
        platform: 'WEB',
      });
      navigate(res.redirectTo === 'ONBOARDING' ? '/onboarding' : '/dashboard');
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to sign in. Please verify your credentials.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#00205C] text-[#FDFDFD] flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="text-center space-y-3">
          <div className="flex justify-center">
            <BrandLogoPlaceholder size="lg" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-wide text-[#FDFDFD]">
              {BRAND_IDENTITY.brandMarkTitle}
            </h1>
            <p className="text-xs font-semibold text-[#F98F08]">
              {BRAND_IDENTITY.poweredByProduct}
            </p>
            <p className="mt-1 text-xs text-[#C7DCFF]">
              {BRAND_IDENTITY.taglinePrimary} · {BRAND_IDENTITY.taglineSecondary}
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-3xl bg-[#FDFDFD] text-[#00205C] p-6 sm:p-8 shadow-2xl border border-[#1A6290]/30 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold flex items-center gap-2">
              <LogIn className="h-5 w-5 text-[#1A6290]" />
              Sign In to Your Account
            </h2>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <label className="block space-y-1 text-xs font-semibold text-[#00205C]">
            <span>Email or Mobile Number (with country code)</span>
            <input
              type="text"
              required
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="student@example.com or +919876543210"
              className="w-full rounded-xl border border-slate-300 bg-[#F4F7FC] px-3.5 py-2.5 text-sm text-[#00205C] focus:border-[#1A6290] focus:outline-none"
            />
          </label>

          <label className="block space-y-1 text-xs font-semibold text-[#00205C]">
            <span>Password</span>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-xl border border-slate-300 bg-[#F4F7FC] px-3.5 py-2.5 text-sm text-[#00205C] focus:border-[#1A6290] focus:outline-none"
            />
          </label>

          <div className="flex items-center justify-between text-xs">
            <Link
              to="/forgot-password"
              className="inline-flex items-center gap-1 font-semibold text-[#1A6290] hover:text-[#00205C]"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Forgot Password?
            </Link>
            <Link to="/register" className="font-bold text-[#F98F08] hover:underline">
              Create New Account
            </Link>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-[#00205C] hover:bg-[#1A6290] py-2.5 text-sm font-bold text-white transition inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing In...
              </>
            ) : (
              <>
                <LogIn className="h-4 w-4 text-[#F98F08]" />
                Sign In
              </>
            )}
          </button>

          <div className="pt-3 border-t border-slate-200 text-center space-y-2">
            <Link
              to="/dashboard"
              className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#287747] hover:underline"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Continue Instantly in Device Workspace (No Login Required)
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
