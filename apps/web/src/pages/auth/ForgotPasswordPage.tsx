import { BRAND_IDENTITY, PASSWORD_POLICY } from '@universal-ai-learning/shared';
import { ArrowLeft, CheckCircle2, KeyRound, Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogoPlaceholder } from '../../components/BrandLogoPlaceholder';
import { usePageMeta } from '../../hooks/usePageMeta';
import { authApi } from '../../services/api/auth.api';
import { ApiClientError } from '../../services/api/client';

export function ForgotPasswordPage() {
  usePageMeta('Reset Password — VIDYA × VIGYAN', 'Reset your UNIVERSAL AI LEARNING account password securely.');

  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [step, setStep] = useState<'REQUEST' | 'RESET' | 'DONE'>('REQUEST');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleRequest(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await authApi.forgotPassword(email.trim());
      setMessage(res.message);
      if (res.devResetToken) {
        setToken(res.devResetToken);
      }
      setStep('RESET');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Request failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleReset(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await authApi.resetPassword({ token: token.trim(), newPassword });
      setMessage(res.message);
      setStep('DONE');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Reset failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#00205C] text-[#FDFDFD] flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <BrandLogoPlaceholder size="md" />
          </div>
          <h1 className="text-xl font-extrabold">{BRAND_IDENTITY.brandMarkTitle}</h1>
          <p className="text-xs font-semibold text-[#F98F08]">
            {BRAND_IDENTITY.poweredByProduct}
          </p>
        </div>

        <div className="rounded-3xl bg-[#FDFDFD] text-[#00205C] p-6 sm:p-8 shadow-2xl border border-[#1A6290]/30 space-y-4">
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-[#1A6290]" />
            Password Recovery
          </h2>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              {error}
            </div>
          )}
          {message && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{message}</span>
            </div>
          )}

          {step === 'REQUEST' && (
            <form onSubmit={handleRequest} className="space-y-4">
              <label className="block space-y-1 text-xs font-semibold">
                <span>Registered Email Address</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@example.com"
                  className="w-full rounded-xl border border-slate-300 bg-[#F4F7FC] px-3.5 py-2.5 text-sm"
                />
              </label>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-[#00205C] hover:bg-[#1A6290] py-2.5 text-sm font-bold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Send Reset Token
              </button>
            </form>
          )}

          {step === 'RESET' && (
            <form onSubmit={handleReset} className="space-y-4">
              <label className="block space-y-1 text-xs font-semibold">
                <span>Reset Token</span>
                <input
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Paste reset token from email"
                  className="w-full rounded-xl border border-slate-300 bg-[#F4F7FC] px-3.5 py-2.5 text-sm font-mono"
                />
              </label>
              <label className="block space-y-1 text-xs font-semibold">
                <span>New Password</span>
                <input
                  type="password"
                  required
                  minLength={PASSWORD_POLICY.minLength}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-[#F4F7FC] px-3.5 py-2.5 text-sm"
                />
              </label>
              <p className="text-[11px] text-[#1A6290]">{PASSWORD_POLICY.rulesDescription}</p>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-[#287747] hover:bg-[#1A6290] py-2.5 text-sm font-bold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Update Password
              </button>
            </form>
          )}

          {step === 'DONE' && (
            <Link
              to="/login"
              className="block w-full rounded-xl bg-[#00205C] py-2.5 text-center text-sm font-bold text-white hover:bg-[#1A6290]"
            >
              Return to Sign In
            </Link>
          )}

          <div className="pt-2 border-t border-slate-200">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1A6290] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
