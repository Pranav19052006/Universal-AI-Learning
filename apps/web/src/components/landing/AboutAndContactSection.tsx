import { BRAND_IDENTITY } from '@universal-ai-learning/shared';
import { CheckCircle2, Loader2, Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ApiClientError, progressApi } from '../../services/api';
import { BrandLogoPlaceholder } from '../BrandLogoPlaceholder';

export function AboutAndContactSection() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleInquiry(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSubmitting(true);
    setError(null);
    setSubmitted(false);
    try {
      await progressApi.createSupportTicket({
        category: 'GENERAL_FEEDBACK',
        subject: `Inquiry from ${name.trim()}`,
        description: `Sender: ${name.trim()} (${email.trim()})\n\n${message.trim()}`,
      });
      setSubmitted(true);
      setName('');
      setEmail('');
      setMessage('');
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to submit inquiry right now. Please try again later.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section id="about" className="bg-[#071B45] text-white py-16 lg:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-6 space-y-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#3B82F6]">
              About the Ecosystem
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold">
              About {BRAND_IDENTITY.productName}
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#C5D7FF] leading-relaxed">
              UNIVERSAL AI LEARNING unifies structured academic curricula, adaptive study
              planning, examination practice, and responsible AI assistance into one secure
              cross-platform ecosystem across Web and Android.
            </p>
          </div>

          <div className="rounded-2xl border border-[#C5D7FF]/20 bg-[#102C5C] p-6 flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <BrandLogoPlaceholder size="md" />
            <div>
              <h3 className="text-lg font-bold text-white">About VIDYA × VIGYAN</h3>
              <p className="mt-1.5 text-sm text-[#C5D7FF] leading-relaxed">
                <strong>VIDYA × VIGYAN</strong> represents the synergy of foundational
                knowledge (<em>Vidya</em>) and scientific inquiry (<em>Vigyan</em>) — powering
                thoughtful educational technology built for clarity, rigour, and accessibility.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl bg-white text-[#071B45] p-6 sm:p-8 shadow-2xl border border-[#C5D7FF]">
          <div className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-[#3B82F6]" />
            <h2 className="text-xl font-bold">Contact &amp; Institutional Inquiries</h2>
          </div>
          <p className="mt-1.5 text-xs text-[#102C5C]">
            Official support email and social channels will be published prior to public
            launch. Use this inquiry preview form to prepare questions for the team.
          </p>

          {submitted && (
            <div className="mt-4 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                Inquiry saved to Support &amp; Feedback records. Our team can view and respond via the Support Desk.
              </span>
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleInquiry} className="mt-5 space-y-4">
            <div>
              <label htmlFor="contact-name" className="block text-sm font-medium mb-1">
                Your Name
              </label>
              <input
                id="contact-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
                className="w-full rounded-xl border border-[#C5D7FF] px-3.5 py-2.5 text-sm text-[#071B45]"
              />
            </div>

            <div>
              <label htmlFor="contact-email" className="block text-sm font-medium mb-1">
                Email Address
              </label>
              <input
                id="contact-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-[#C5D7FF] px-3.5 py-2.5 text-sm text-[#071B45]"
              />
            </div>

            <div>
              <label htmlFor="contact-message" className="block text-sm font-medium mb-1">
                Message
              </label>
              <textarea
                id="contact-message"
                rows={3}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell us about your school, exam track, or question..."
                className="w-full rounded-xl border border-[#C5D7FF] px-3.5 py-2.5 text-sm text-[#071B45]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#3B82F6] py-3 text-sm font-semibold text-white hover:bg-blue-600 transition cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? 'Submitting...' : 'Send Inquiry'}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
