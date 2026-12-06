import type {
  BatchLectureLinkDTO,
  ConnectedBatchDTO,
  LearningResourceDTO,
  PWConnectorStatusDTO,
  PWUrlValidationResultDTO,
} from '@universal-ai-learning/shared';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  FolderOpen,
  Layers,
  Loader2,
  Play,
  Plus,
  UserCheck,
  Video,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ApiClientError, apiRequest } from '../lib/apiClient';
import { formatDurationHMS } from '../lib/lectureTimerEngine';

export interface ActivePwLectureSelection {
  batch: ConnectedBatchDTO;
  link: BatchLectureLinkDTO;
  resource: LearningResourceDTO;
}

interface MyPwBatchesSectionProps {
  activeLinkId?: string | null;
  onSelectLectureForPlayer: (selection: ActivePwLectureSelection) => void;
  refreshSignal?: number;
}

export function MyPwBatchesSection({
  activeLinkId,
  onSelectLectureForPlayer,
  refreshSignal = 0,
}: MyPwBatchesSectionProps) {
  const [batches, setBatches] = useState<ConnectedBatchDTO[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [connectorStatus, setConnectorStatus] =
    useState<PWConnectorStatusDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [openingLinkId, setOpeningLinkId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Filters inside selected batch
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [chapterFilter, setChapterFilter] = useState<string>('ALL');

  // Inline "Add PW Batch" form toggle & fields
  const [showAddBatch, setShowAddBatch] = useState(false);
  const [batchName, setBatchName] = useState('');
  const [batchUrl, setBatchUrl] = useState('');
  const [examCategory, setExamCategory] = useState('NEET');
  const [subjectsCsv, setSubjectsCsv] = useState('Physics, Chemistry, Biology');
  const [urlValidation, setUrlValidation] =
    useState<PWUrlValidationResultDTO | null>(null);
  const [savingBatch, setSavingBatch] = useState(false);

  // Inline "Add PW Lecture URL" form toggle & fields
  const [showAddLecture, setShowAddLecture] = useState(false);
  const [lecTitle, setLecTitle] = useState('');
  const [lecUrl, setLecUrl] = useState('');
  const [lecTeacher, setLecTeacher] = useState('');
  const [lecDurationMins, setLecDurationMins] = useState('90');
  const [lecSubjectId, setLecSubjectId] = useState('');
  const [lecChapterId, setLecChapterId] = useState('');
  const [lecNotes, setLecNotes] = useState('');
  const [savingLecture, setSavingLecture] = useState(false);

  const loadBatches = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, status] = await Promise.all([
        apiRequest<ConnectedBatchDTO[]>('/integrations/pw/batches'),
        apiRequest<PWConnectorStatusDTO>('/integrations/pw/connector-status'),
      ]);
      setBatches(list);
      setConnectorStatus(status);
      if (list.length > 0) {
        setSelectedBatchId((prev) =>
          prev && list.some((b) => b.id === prev) ? prev : list[0].id,
        );
      } else {
        setSelectedBatchId('');
      }
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to load My PW Batches.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBatches();
  }, [loadBatches, refreshSignal]);

  const activeBatch = useMemo(
    () => batches.find((b) => b.id === selectedBatchId) ?? batches[0] ?? null,
    [batches, selectedBatchId],
  );

  // Reset subject/chapter filter defaults when switching batches
  useEffect(() => {
    setSubjectFilter('ALL');
    setChapterFilter('ALL');
    if (activeBatch?.subjects[0]) {
      setLecSubjectId(activeBatch.subjects[0].id);
      setLecChapterId(activeBatch.subjects[0].chapters[0]?.id ?? '');
    } else {
      setLecSubjectId('');
      setLecChapterId('');
    }
  }, [activeBatch?.id]);

  const availableChapters = useMemo(() => {
    if (!activeBatch) return [];
    if (subjectFilter === 'ALL') {
      return activeBatch.subjects.flatMap((s) =>
        s.chapters.map((ch) => ({ ...ch, subjectName: s.name })),
      );
    }
    const sub = activeBatch.subjects.find((s) => s.id === subjectFilter);
    return (sub?.chapters ?? []).map((ch) => ({ ...ch, subjectName: sub?.name ?? '' }));
  }, [activeBatch, subjectFilter]);

  const filteredLectures = useMemo(() => {
    if (!activeBatch) return [];
    const lectureItems = activeBatch.links.filter((l) => l.itemType === 'LECTURE');
    return lectureItems.filter((l) => {
      if (subjectFilter !== 'ALL' && l.subjectId !== subjectFilter) return false;
      if (chapterFilter !== 'ALL' && l.chapterId !== chapterFilter) return false;
      return true;
    });
  }, [activeBatch, subjectFilter, chapterFilter]);

  async function handleValidateBatchUrl() {
    if (!batchUrl.trim()) return;
    setError(null);
    try {
      const res = await apiRequest<PWUrlValidationResultDTO>(
        '/integrations/pw/validate-url',
        {
          method: 'POST',
          body: JSON.stringify({ url: batchUrl.trim() }),
        },
      );
      setUrlValidation(res);
      if (res.suggestedBatchName && !batchName.trim()) {
        setBatchName(res.suggestedBatchName);
      }
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Invalid Physics Wallah URL.',
      );
    }
  }

  async function handleCreateBatch(e: FormEvent) {
    e.preventDefault();
    setSavingBatch(true);
    setError(null);
    setStatusMessage(null);
    try {
      const created = await apiRequest<ConnectedBatchDTO>('/integrations/pw/batches', {
        method: 'POST',
        body: JSON.stringify({
          batchName: batchName.trim(),
          batchUrl: batchUrl.trim(),
          examCategory,
          subjects: subjectsCsv,
        }),
      });
      setBatches((prev) => [created, ...prev]);
      setSelectedBatchId(created.id);
      setBatchName('');
      setBatchUrl('');
      setUrlValidation(null);
      setShowAddBatch(false);
      setShowAddLecture(true);
      setStatusMessage(
        `Added PW Batch "${created.batchName}". Add a PW lecture URL below or import PDFs/DPPs.`,
      );
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Unable to save PW batch.',
      );
    } finally {
      setSavingBatch(false);
    }
  }

  async function handleAddLectureLink(e: FormEvent) {
    e.preventDefault();
    if (!activeBatch) return;
    setSavingLecture(true);
    setError(null);
    setStatusMessage(null);
    try {
      const dur = Number(lecDurationMins);
      const created = await apiRequest<BatchLectureLinkDTO>(
        `/integrations/pw/batches/${activeBatch.id}/links`,
        {
          method: 'POST',
          body: JSON.stringify({
            itemType: 'LECTURE',
            title: lecTitle.trim(),
            externalUrl: lecUrl.trim(),
            teacherName: lecTeacher.trim() || undefined,
            durationMinutes: Number.isFinite(dur) && dur > 0 ? Math.round(dur) : undefined,
            subjectId: lecSubjectId || null,
            chapterId: lecChapterId || null,
            notes: lecNotes.trim() || undefined,
          }),
        },
      );
      setLecTitle('');
      setLecUrl('');
      setLecTeacher('');
      setLecNotes('');
      setShowAddLecture(false);
      await loadBatches();
      // Immediately open it in the player for seamless workflow
      await handleContinueLecture(activeBatch, created);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to save PW lecture link.',
      );
    } finally {
      setSavingLecture(false);
    }
  }

  async function handleContinueLecture(
    batch: ConnectedBatchDTO,
    link: BatchLectureLinkDTO,
  ) {
    setOpeningLinkId(link.id);
    setError(null);
    try {
      const res = await apiRequest<{
        link: BatchLectureLinkDTO;
        resource: LearningResourceDTO | null;
      }>(`/integrations/pw/links/${link.id}/open-workspace`, {
        method: 'POST',
      });
      if (!res.resource) {
        throw new Error('Could not prepare lecture workspace resource.');
      }
      onSelectLectureForPlayer({
        batch,
        link: res.link,
        resource: res.resource,
      });
    } catch (err) {
      setError(
        err instanceof ApiClientError || err instanceof Error
          ? err.message
          : 'Unable to open PW lecture workspace.',
      );
    } finally {
      setOpeningLinkId(null);
    }
  }

  const formChapters = useMemo(() => {
    if (!activeBatch) return [];
    const sub = activeBatch.subjects.find((s) => s.id === lecSubjectId);
    return sub?.chapters ?? [];
  }, [activeBatch, lecSubjectId]);

  return (
    <section
      aria-label="My PW Batches"
      className="rounded-3xl bg-[#00205C] text-[#FDFDFD] border border-[#1A6290]/40 p-5 sm:p-6 shadow-md space-y-5"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-4">
        <div className="space-y-1">
          <h2 className="text-lg sm:text-xl font-extrabold text-white flex items-center gap-2">
            <Layers className="h-5 w-5 text-[#F98F08]" />
            My PW Batches
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddBatch((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#F98F08] px-3.5 py-2 text-xs font-extrabold text-[#00205C] hover:bg-[#fb9f2b] transition cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            {showAddBatch ? 'Close Batch Form' : 'Add PW Batch'}
          </button>
          {activeBatch && (
            <button
              type="button"
              onClick={() => setShowAddLecture((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#3B82F6]/60 bg-[#0A2E6E] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1A6290] transition cursor-pointer"
            >
              <Video className="h-3.5 w-3.5 text-[#F98F08]" />
              {showAddLecture ? 'Cancel Lecture' : 'Paste PW Lecture URL'}
            </button>
          )}
          <Link
            to="/integrations/pw"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-[#C7DCFF] hover:bg-white/15 hover:text-white transition"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            Full Batch Manager
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-400/40 bg-rose-500/20 px-4 py-2.5 text-xs text-rose-100">
          {error}
        </div>
      )}
      {statusMessage && (
        <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-4 py-2.5 text-xs text-emerald-100">
          {statusMessage}
        </div>
      )}

      {/* Inline Add PW Batch Form */}
      {showAddBatch && (
        <form
          onSubmit={(e) => void handleCreateBatch(e)}
          className="rounded-2xl border border-[#F98F08]/40 bg-[#071B45] p-4 space-y-3"
        >
          <div className="text-xs font-bold text-[#F98F08]">
            Connect New PW Batch (Preserves Your PW Account &amp; Subscription)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-[#C7DCFF]">Batch Name *</span>
              <input
                type="text"
                required
                value={batchName}
                onChange={(e) => setBatchName(e.target.value)}
                placeholder="e.g., Lakshya NEET 2026"
                className="w-full rounded-xl border border-white/20 bg-[#102C5C] px-3 py-2 text-white placeholder-[#C7DCFF]/60"
              />
            </label>
            <div className="space-y-1">
              <span className="text-[#C7DCFF]">Official PW Batch URL *</span>
              <div className="flex gap-2">
                <input
                  type="url"
                  required
                  value={batchUrl}
                  onChange={(e) => {
                    setBatchUrl(e.target.value);
                    setUrlValidation(null);
                  }}
                  placeholder="https://www.pw.live/study/batches/lakshya-neet"
                  className="flex-1 rounded-xl border border-white/20 bg-[#102C5C] px-3 py-2 text-white placeholder-[#C7DCFF]/60"
                />
                <button
                  type="button"
                  onClick={() => void handleValidateBatchUrl()}
                  className="rounded-xl border border-[#3B82F6] bg-[#102C5C] px-3 py-2 text-[11px] font-bold text-[#C7DCFF] hover:text-white cursor-pointer"
                >
                  Verify
                </button>
              </div>
              {urlValidation && (
                <p
                  className={`text-[11px] ${
                    urlValidation.isPwDomain ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {urlValidation.message}
                </p>
              )}
            </div>
            <label className="space-y-1">
              <span className="text-[#C7DCFF]">Exam Category</span>
              <select
                value={examCategory}
                onChange={(e) => setExamCategory(e.target.value)}
                className="w-full rounded-xl border border-white/20 bg-[#102C5C] px-3 py-2 text-white"
              >
                <option value="NEET">NEET</option>
                <option value="JEE">JEE</option>
                <option value="BOARDS">Boards</option>
                <option value="FOUNDATION">Foundation</option>
                <option value="UPSC">UPSC</option>
                <option value="GATE">GATE</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[#C7DCFF]">Subjects (comma-separated)</span>
              <input
                type="text"
                value={subjectsCsv}
                onChange={(e) => setSubjectsCsv(e.target.value)}
                className="w-full rounded-xl border border-white/20 bg-[#102C5C] px-3 py-2 text-white"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="submit"
              disabled={savingBatch}
              className="rounded-xl bg-[#F98F08] px-4 py-2 text-xs font-extrabold text-[#00205C] hover:bg-[#fb9f2b] disabled:opacity-50 cursor-pointer"
            >
              {savingBatch ? 'Saving Batch...' : 'Save PW Batch'}
            </button>
          </div>
        </form>
      )}

      {/* Batch Selector + Empty State */}
      {loading ? (
        <div className="flex items-center gap-2 text-xs text-[#C7DCFF] py-4">
          <Loader2 className="h-4 w-4 animate-spin text-[#F98F08]" />
          Loading connected PW batches...
        </div>
      ) : batches.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/25 bg-[#071B45] p-6 text-center space-y-3">
          <Layers className="h-8 w-8 text-[#F98F08] mx-auto" />
          <div className="text-sm font-bold text-white">
            No PW Batches Connected Yet
          </div>
          <p className="text-xs text-[#C7DCFF] max-w-lg mx-auto">
            Click <strong>Add PW Batch</strong> to organize your Physics Wallah batch subjects, chapters, teachers, and lecture URLs alongside your YouTube lectures.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Batch Pills Strip */}
          <div className="flex flex-wrap items-center gap-2">
            {batches.map((b) => {
              const isSelected = b.id === activeBatch?.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBatchId(b.id)}
                  className={`rounded-2xl border px-3.5 py-2 text-left transition cursor-pointer ${
                    isSelected
                      ? 'border-[#F98F08] bg-[#F98F08] text-[#00205C]'
                      : 'border-white/20 bg-[#0A2E6E] text-white hover:border-[#3B82F6]'
                  }`}
                >
                  <div className="text-xs font-extrabold">{b.batchName}</div>
                  <div
                    className={`text-[10px] font-semibold ${
                      isSelected ? 'text-[#00205C]/80' : 'text-[#C7DCFF]'
                    }`}
                  >
                    {b.examCategory} • {b.progress?.completedLectures ?? 0}/
                    {b.progress?.totalLectures ?? 0} lectures •{' '}
                    {b.progress?.completionPercent ?? 0}%
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Batch Controls: Subject / Teacher Summary + Chapter Filter + Add Lecture Form */}
          {activeBatch && (
            <>
              <div className="rounded-2xl bg-[#071B45] border border-white/15 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-extrabold text-white">
                        {activeBatch.batchName}
                      </span>
                      <a
                        href={activeBatch.batchUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#F98F08] hover:underline"
                      >
                        Open Batch on PW <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                    {activeBatch.subjects.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {activeBatch.subjects.map((sub) => (
                          <span
                            key={sub.id}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#102C5C] border border-white/10 px-2 py-0.5 text-[11px] text-[#C7DCFF]"
                          >
                            <BookOpen className="h-3 w-3 text-[#3B82F6]" />
                            <strong className="text-white">{sub.name}</strong>
                            {sub.teacherName ? ` (${sub.teacherName})` : ''}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Subject & Chapter Filters */}
                  <div className="flex flex-wrap gap-2 text-xs">
                    <select
                      aria-label="Filter PW lectures by subject"
                      value={subjectFilter}
                      onChange={(e) => {
                        setSubjectFilter(e.target.value);
                        setChapterFilter('ALL');
                      }}
                      className="rounded-xl border border-white/20 bg-[#102C5C] px-3 py-1.5 text-xs text-white"
                    >
                      <option value="ALL">All Subjects</option>
                      {activeBatch.subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                          {s.teacherName ? ` — ${s.teacherName}` : ''}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Filter PW lectures by chapter"
                      value={chapterFilter}
                      onChange={(e) => setChapterFilter(e.target.value)}
                      className="rounded-xl border border-white/20 bg-[#102C5C] px-3 py-1.5 text-xs text-white"
                    >
                      <option value="ALL">All Chapters</option>
                      {availableChapters.map((ch) => (
                        <option key={ch.id} value={ch.id}>
                          {ch.title}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Inline Paste Individual PW Lecture URL Form */}
                {showAddLecture && (
                  <form
                    onSubmit={(e) => void handleAddLectureLink(e)}
                    className="rounded-xl border border-[#3B82F6]/40 bg-[#0A2E6E] p-3.5 space-y-3"
                  >
                    <div className="text-xs font-bold text-[#F98F08]">
                      Add PW Lecture URL to {activeBatch.batchName}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                      <label className="space-y-1">
                        <span className="text-[#C7DCFF]">Lecture Title *</span>
                        <input
                          type="text"
                          required
                          value={lecTitle}
                          onChange={(e) => setLecTitle(e.target.value)}
                          placeholder="e.g., Electrostatics Lecture 01"
                          className="w-full rounded-xl border border-white/20 bg-[#071B45] px-3 py-1.5 text-white"
                        />
                      </label>
                      <label className="space-y-1 md:col-span-2">
                        <span className="text-[#C7DCFF]">PW Lecture URL *</span>
                        <input
                          type="url"
                          required
                          value={lecUrl}
                          onChange={(e) => setLecUrl(e.target.value)}
                          placeholder="https://www.pw.live/study/batches/.../lecture-01"
                          className="w-full rounded-xl border border-white/20 bg-[#071B45] px-3 py-1.5 text-white"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[#C7DCFF]">Teacher / Faculty</span>
                        <input
                          type="text"
                          value={lecTeacher}
                          onChange={(e) => setLecTeacher(e.target.value)}
                          placeholder="e.g., MR Sir / Alakh Sir"
                          className="w-full rounded-xl border border-white/20 bg-[#071B45] px-3 py-1.5 text-white"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[#C7DCFF]">Duration (minutes)</span>
                        <input
                          type="number"
                          min={1}
                          max={1440}
                          value={lecDurationMins}
                          onChange={(e) => setLecDurationMins(e.target.value)}
                          className="w-full rounded-xl border border-white/20 bg-[#071B45] px-3 py-1.5 text-white"
                        />
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="space-y-1">
                          <span className="text-[#C7DCFF]">Subject</span>
                          <select
                            value={lecSubjectId}
                            onChange={(e) => {
                              setLecSubjectId(e.target.value);
                              const sub = activeBatch.subjects.find(
                                (s) => s.id === e.target.value,
                              );
                              setLecChapterId(sub?.chapters[0]?.id ?? '');
                            }}
                            className="w-full rounded-xl border border-white/20 bg-[#071B45] px-2 py-1.5 text-white"
                          >
                            <option value="">Any Subject</option>
                            {activeBatch.subjects.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="text-[#C7DCFF]">Chapter</span>
                          <select
                            value={lecChapterId}
                            onChange={(e) => setLecChapterId(e.target.value)}
                            className="w-full rounded-xl border border-white/20 bg-[#071B45] px-2 py-1.5 text-white"
                          >
                            <option value="">Any Chapter</option>
                            {formChapters.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.title}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                    </div>
                    <label className="block space-y-1 text-xs">
                      <span className="text-[#C7DCFF]">
                        Optional Lecture Transcript / Notes (used strictly for grounded AI tools)
                      </span>
                      <textarea
                        rows={2}
                        value={lecNotes}
                        onChange={(e) => setLecNotes(e.target.value)}
                        placeholder="Paste your permitted transcript or class summary here (optional)..."
                        className="w-full rounded-xl border border-white/20 bg-[#071B45] px-3 py-1.5 text-white"
                      />
                    </label>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={savingLecture}
                        className="rounded-xl bg-[#F98F08] px-4 py-2 text-xs font-extrabold text-[#00205C] hover:bg-[#fb9f2b] disabled:opacity-50 cursor-pointer"
                      >
                        {savingLecture ? 'Saving Lecture...' : 'Add & Open in Lecture Player'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Lectures List */}
                {filteredLectures.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/20 p-5 text-center text-xs text-[#C7DCFF]">
                    No lectures match this filter yet. Click{' '}
                    <strong>Paste PW Lecture URL</strong> above or manage chapters in{' '}
                    <Link to="/integrations/pw" className="text-[#F98F08] underline">
                      Full Batch Manager
                    </Link>
                    .
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {filteredLectures.map((lec) => {
                      const isActive = lec.id === activeLinkId;
                      const totalSecs = (lec.durationMinutes ?? 0) * 60;
                      const pct =
                        totalSecs > 0
                          ? Math.min(
                              100,
                              Math.round((lec.lastPositionSeconds / totalSecs) * 100),
                            )
                          : lec.isCompleted
                            ? 100
                            : 0;
                      const isBusy = openingLinkId === lec.id;
                      const statusLabel = lec.isCompleted
                        ? 'Completed'
                        : lec.lastPositionSeconds > 0 || lec.watchedSeconds > 0
                          ? 'In Progress'
                          : 'Not Started';

                      return (
                        <div
                          key={lec.id}
                          className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition ${
                            isActive
                              ? 'border-[#F98F08] bg-[#102C5C] shadow-md'
                              : 'border-white/15 bg-[#0A2E6E]/80 hover:border-[#3B82F6]'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2 text-[10px]">
                              <span className="rounded-full bg-white/10 px-2 py-0.5 font-semibold text-[#C7DCFF] truncate">
                                {lec.subjectName ?? activeBatch.examCategory}
                                {lec.chapterTitle ? ` • ${lec.chapterTitle}` : ''}
                              </span>
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 font-bold ${
                                  lec.isCompleted
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : lec.lastPositionSeconds > 0
                                      ? 'bg-[#3B82F6]/25 text-blue-200'
                                      : 'bg-white/10 text-[#C7DCFF]'
                                }`}
                              >
                                {statusLabel}
                              </span>
                            </div>

                            <h3 className="text-sm font-extrabold text-white line-clamp-2">
                              {lec.title}
                            </h3>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#C7DCFF]">
                              {lec.teacherName && (
                                <span className="inline-flex items-center gap-1">
                                  <UserCheck className="h-3 w-3 text-[#F98F08]" />
                                  {lec.teacherName}
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3 w-3 text-[#3B82F6]" />
                                {lec.durationMinutes
                                  ? `${lec.durationMinutes} min`
                                  : 'Duration unset'}
                              </span>
                            </div>

                            {/* Position & Progress Bar */}
                            <div className="space-y-1">
                              <div className="flex justify-between text-[10px] text-[#C7DCFF]">
                                <span>
                                  Saved pos: {formatDurationHMS(lec.lastPositionSeconds)}
                                </span>
                                <span>{pct}%</span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-[#071B45] overflow-hidden">
                                <div
                                  className="h-full bg-[#3B82F6]"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void handleContinueLecture(activeBatch, lec)
                              }
                              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F98F08] px-3 py-2 text-xs font-extrabold text-[#00205C] hover:bg-[#fb9f2b] disabled:opacity-60 cursor-pointer"
                            >
                              {isBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Play className="h-3.5 w-3.5 fill-current" />
                              )}
                              {lec.lastPositionSeconds > 0
                                ? 'Continue Learning'
                                : 'Open Lecture'}
                            </button>
                            <a
                              href={lec.externalUrl}
                              target="_blank"
                              rel="noreferrer"
                              title="Open on Official PW Portal"
                              className="rounded-xl border border-white/20 bg-[#071B45] p-2 text-[#C7DCFF] hover:text-white"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                            {lec.isCompleted && (
                              <CheckCircle2
                                className="h-4 w-4 text-emerald-400 shrink-0"
                                aria-label="Lecture completed"
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
