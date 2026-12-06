import type { IncorrectQuestionDTO } from '@universal-ai-learning/shared';
import { CheckCircle2, Flame } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExamWorkspaceShell } from '../../components/ExamWorkspaceShell';
import { MathText } from '../../components/MathText';
import { usePageMeta } from '../../hooks/usePageMeta';
import { examApi } from '../../lib/examApi';

export function IncorrectQuestionsPage() {
  usePageMeta('Mistake Bank', 'Track wrong answers, add notes, and generate revision DPPs from mistakes.');
  const navigate = useNavigate();

  const [items, setItems] = useState<IncorrectQuestionDTO[]>([]);
  const [noteEdits, setNoteEdits] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  async function loadAll() {
    try {
      const res = await examApi.listIncorrectQuestions();
      setItems(res.items);
      const map: Record<string, string> = {};
      for (const item of res.items) map[item.id] = item.notes ?? '';
      setNoteEdits(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load incorrect questions.');
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function handleGenerateMistakeDpp() {
    setError(null);
    try {
      await examApi.generateDpp({
        dppKind: 'WEAK_TOPIC',
        title: 'Mistake Revision Drill',
        questionCount: Math.min(10, Math.max(1, items.filter((i) => !i.mastered).length)),
      });
      navigate('/exams/dpp');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create mistake revision DPP.');
    }
  }

  return (
    <ExamWorkspaceShell
      title="Incorrect Question Collection (Mistake Bank)"
      subtitle="Every wrong answer from Mock Tests and DPPs is tracked here for targeted revision."
    >
      <div className="flex justify-end">
        <button
          type="button"
          disabled={items.filter((i) => !i.mastered).length === 0}
          onClick={() => void handleGenerateMistakeDpp()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-600 disabled:opacity-40 cursor-pointer"
        >
          <Flame className="h-4 w-4" />
          Generate Revision DPP from Mistakes
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-red-500/20 px-4 py-2 text-xs text-red-200">{error}</div>
      )}

      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-6 text-sm text-[#C5D7FF]">
            No incorrect questions recorded yet.
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-2.5"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#C5D7FF]">
                  {item.sourceType} • Missed {item.timesMissed}x •{' '}
                  {item.mastered ? 'Mastered' : 'Needs Review'}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await examApi.updateIncorrectQuestion(item.id, {
                      mastered: !item.mastered,
                    });
                    await loadAll();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-white cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {item.mastered ? 'Reopen' : 'Mark Mastered'}
                </button>
              </div>
              <div className="text-sm font-medium text-white">
                <MathText text={item.question.stemMarkdown} />
              </div>
              <div className="text-xs text-emerald-300 space-y-1">
                <div className="font-semibold">Key: {item.question.correctAnswerKey}</div>
                {item.question.explanationMarkdown && (
                  <div className="text-[#C5D7FF]">
                    <MathText text={item.question.explanationMarkdown} />
                  </div>
                )}
              </div>
              <div className="flex gap-2 text-xs">
                <input
                  type="text"
                  value={noteEdits[item.id] ?? ''}
                  onChange={(e) =>
                    setNoteEdits((p) => ({ ...p, [item.id]: e.target.value }))
                  }
                  placeholder="Why did you miss this?"
                  className="flex-1 rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-1.5 text-white"
                />
                <button
                  type="button"
                  onClick={async () => {
                    await examApi.updateIncorrectQuestion(item.id, {
                      notes: noteEdits[item.id] ?? '',
                    });
                    await loadAll();
                  }}
                  className="rounded-xl border border-[#3B82F6] px-3 py-1.5 text-white cursor-pointer"
                >
                  Save Note
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </ExamWorkspaceShell>
  );
}
