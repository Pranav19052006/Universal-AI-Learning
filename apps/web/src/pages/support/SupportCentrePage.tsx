import type { SupportCategory } from '@universal-ai-learning/shared';
import { HelpCircle, Send } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { EngagementShell } from '../../components/EngagementShell';
import { ApiError } from '../../lib/apiClient';
import { engagementApi } from '../../lib/engagementApi';

const CATEGORIES: Array<{ value: SupportCategory; label: string }> = [
  { value: 'TECHNICAL', label: 'Technical Issue' },
  { value: 'LOGIN', label: 'Login & Account Access' },
  { value: 'INCORRECT_QUESTION', label: 'Incorrect Question / PYQ Error' },
  { value: 'INCORRECT_EXPLANATION', label: 'Incorrect Explanation' },
  { value: 'AI_TUTOR', label: 'AI Tutor Issue' },
  { value: 'UPLOAD_FAILURE', label: 'Document Upload / OCR Failure' },
  { value: 'FEATURE_REQUEST', label: 'Feature Request' },
  { value: 'GENERAL_FEEDBACK', label: 'General Feedback' },
];

export function SupportCentrePage() {
  const navigate = useNavigate();
  const [category, setCategory] = useState<SupportCategory>('TECHNICAL');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [relatedQuestionId, setRelatedQuestionId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await engagementApi.createSupportTicket({
        category,
        subject,
        description,
        relatedQuestionId: relatedQuestionId.trim() || undefined,
      });
      navigate('/support/tickets');
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to submit support ticket.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <EngagementShell
      section="support"
      title="Student Support & Feedback Centre"
      subtitle="Report technical bugs, question errors, AI tutor issues, or feature suggestions directly to our moderation team."
    >
      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-2 rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-6 space-y-4"
        >
          <div className="flex items-center gap-2 text-base font-semibold text-white">
            <HelpCircle className="h-5 w-5 text-[#3B82F6]" />
            Submit a New Support Ticket
          </div>

          {error && (
            <div className="rounded-xl bg-red-950/60 border border-red-400/40 p-3 text-sm text-red-200">
              {error}
            </div>
          )}

          <label className="block text-sm text-[#C5D7FF]">
            Issue Category
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as SupportCategory)}
              className="mt-1 w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2.5 text-white"
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm text-[#C5D7FF]">
            Subject
            <input
              type="text"
              required
              minLength={4}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Concise summary of the issue or suggestion"
              className="mt-1 w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2.5 text-white"
            />
          </label>

          <label className="block text-sm text-[#C5D7FF]">
            Detailed Description
            <textarea
              required
              minLength={10}
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Include steps to reproduce, exam/subject details, or question ID..."
              className="mt-1 w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2.5 text-white"
            />
          </label>

          <label className="block text-sm text-[#C5D7FF]">
            Related Question ID (Optional)
            <input
              type="text"
              value={relatedQuestionId}
              onChange={(e) => setRelatedQuestionId(e.target.value)}
              placeholder="Optional question reference ID"
              className="mt-1 w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2.5 text-white"
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-[#3B82F6] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-600 cursor-pointer"
          >
            <Send className="h-4 w-4" />
            {submitting ? 'Submitting...' : 'Submit Ticket'}
          </button>
        </form>

        <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-6 space-y-3 h-fit">
          <div className="text-base font-semibold text-white">Your Privacy &amp; Tracking</div>
          <p className="text-xs text-[#C5D7FF] leading-relaxed">
            Every ticket receives a unique tracking ID, private ownership isolation, and
            live status updates from Open → In Progress → Resolved.
          </p>
          <Link
            to="/support/tickets"
            className="inline-block rounded-xl border border-[#3B82F6]/50 bg-[#071B45] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15366E]"
          >
            View My Support Tickets →
          </Link>
        </div>
      </div>
    </EngagementShell>
  );
}
