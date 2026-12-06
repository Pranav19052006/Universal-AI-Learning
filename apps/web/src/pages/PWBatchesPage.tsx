import {
  BRAND_IDENTITY,
  type BatchLinkItemType,
  type ConnectedBatchDTO,
  type ImportedMaterialCategory,
  type PWConnectorStatusDTO,
  type PWUrlValidationResultDTO,
} from '@universal-ai-learning/shared';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileText,
  FileUp,
  History,
  Layers,
  Loader2,
  MessageSquare,
  Network,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
  Unlink,
  Video,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogoPlaceholder } from '../components/BrandLogoPlaceholder';
import { usePageMeta } from '../hooks/usePageMeta';
import { ApiClientError, apiRequest, uploadWithProgress } from '../lib/apiClient';

type BatchWorkspaceTab =
  | 'BATCHES_ORG'
  | 'LECTURES'
  | 'IMPORTED_NOTES'
  | 'DPP_LIBRARY'
  | 'REVISION_HISTORY';

export function PWBatchesPage() {
  usePageMeta(
    'My Connected Batches — Physics Wallah',
    'Organise PW batches, subjects, chapters, DPPs, lecture URLs, and authorised PDF notes with VIDYA × VIGYAN AI.',
  );

  const [batches, setBatches] = useState<ConnectedBatchDTO[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [connectorStatus, setConnectorStatus] = useState<PWConnectorStatusDTO | null>(
    null,
  );
  const [activeTab, setActiveTab] = useState<BatchWorkspaceTab>('BATCHES_ORG');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Connect / Save PW Batch form state (zero PW credentials!)
  const [batchUrl, setBatchUrl] = useState('');
  const [batchName, setBatchName] = useState('');
  const [examCategory, setExamCategory] = useState('NEET');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [subjectsInput, setSubjectsInput] = useState('Physics, Chemistry, Biology');
  const [validating, setValidating] = useState(false);
  const [urlValidation, setUrlValidation] =
    useState<PWUrlValidationResultDTO | null>(null);
  const [savingBatch, setSavingBatch] = useState(false);

  // Subject / Chapter / Link addition forms
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectTeacher, setNewSubjectTeacher] = useState('');
  const [chapterSubjectId, setChapterSubjectId] = useState('');
  const [newChapterTitle, setNewChapterTitle] = useState('');

  const [linkType, setLinkType] = useState<BatchLinkItemType>('LECTURE');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkSubjectId, setLinkSubjectId] = useState('');
  const [linkChapterId, setLinkChapterId] = useState('');

  // Authorised Material Import (PDF / DPP / TXT / DOCX / Personal Note)
  const [materialCategory, setMaterialCategory] =
    useState<ImportedMaterialCategory>('PW_PDF_NOTES');
  const [materialTitle, setMaterialTitle] = useState('');
  const [materialSubjectId, setMaterialSubjectId] = useState('');
  const [materialChapterId, setMaterialChapterId] = useState('');
  const [personalNoteText, setPersonalNoteText] = useState('');
  const [importingMaterial, setImportingMaterial] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [batchList, status] = await Promise.all([
        apiRequest<ConnectedBatchDTO[]>('/integrations/pw/batches'),
        apiRequest<PWConnectorStatusDTO>('/integrations/pw/connector-status'),
      ]);
      setBatches(batchList);
      setConnectorStatus(status);
      if (batchList.length > 0) {
        setSelectedBatchId((prev) =>
          batchList.some((b) => b.id === prev) ? prev : batchList[0].id,
        );
      } else {
        setSelectedBatchId('');
      }
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to load connected Physics Wallah batches.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeBatch = useMemo(
    () => batches.find((b) => b.id === selectedBatchId) ?? null,
    [batches, selectedBatchId],
  );

  async function handleValidatePwUrl() {
    if (!batchUrl.trim()) {
      setError('Enter a Physics Wallah batch URL first.');
      return;
    }
    setValidating(true);
    setError(null);
    try {
      const result = await apiRequest<PWUrlValidationResultDTO>(
        '/integrations/pw/validate-url',
        {
          method: 'POST',
          body: JSON.stringify({ url: batchUrl.trim() }),
        },
      );
      setUrlValidation(result);
      if (result.valid && result.suggestedBatchName && !batchName.trim()) {
        setBatchName(result.suggestedBatchName);
      }
    } catch (err) {
      setUrlValidation(null);
      setError(
        err instanceof ApiClientError ? err.message : 'Unable to validate URL.',
      );
    } finally {
      setValidating(false);
    }
  }

  async function handleSaveBatch(e: FormEvent) {
    e.preventDefault();
    if (!batchName.trim() || !batchUrl.trim()) {
      setError('Batch name and Physics Wallah URL are required.');
      return;
    }
    setSavingBatch(true);
    setError(null);
    setSuccess(null);
    try {
      const created = await apiRequest<ConnectedBatchDTO>('/integrations/pw/batches', {
        method: 'POST',
        body: JSON.stringify({
          batchName: batchName.trim(),
          batchUrl: batchUrl.trim(),
          examCategory,
          startDate: startDate || null,
          endDate: endDate || null,
          subjects: subjectsInput
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      setSuccess(`Saved connected batch "${created.batchName}".`);
      setBatchUrl('');
      setBatchName('');
      setUrlValidation(null);
      setSelectedBatchId(created.id);
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to save PW batch.',
      );
    } finally {
      setSavingBatch(false);
    }
  }

  async function handleDisconnectBatch(batch: ConnectedBatchDTO) {
    setError(null);
    setSuccess(null);
    const nextStatus = batch.status === 'CONNECTED' ? 'DISCONNECTED' : 'CONNECTED';
    try {
      await apiRequest(`/integrations/pw/batches/${batch.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setSuccess(
        nextStatus === 'DISCONNECTED'
          ? `Disconnected "${batch.batchName}". Your imported files remain safe.`
          : `Reconnected "${batch.batchName}".`,
      );
      await loadData();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Status update failed.');
    }
  }

  async function handleDeleteBatch(batchId: string) {
    setError(null);
    try {
      await apiRequest(`/integrations/pw/batches/${batchId}`, {
        method: 'DELETE',
      });
      setSuccess('Removed connected batch from your workspace.');
      await loadData();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Delete failed.');
    }
  }

  async function handleAddSubject(e: FormEvent) {
    e.preventDefault();
    if (!activeBatch || !newSubjectName.trim()) return;
    setError(null);
    try {
      await apiRequest(`/integrations/pw/batches/${activeBatch.id}/subjects`, {
        method: 'POST',
        body: JSON.stringify({
          name: newSubjectName.trim(),
          teacherName: newSubjectTeacher.trim() || undefined,
        }),
      });
      setNewSubjectName('');
      setNewSubjectTeacher('');
      await loadData();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to add subject.');
    }
  }

  async function handleAddChapter(e: FormEvent) {
    e.preventDefault();
    if (!chapterSubjectId || !newChapterTitle.trim()) return;
    setError(null);
    try {
      await apiRequest(`/integrations/pw/subjects/${chapterSubjectId}/chapters`, {
        method: 'POST',
        body: JSON.stringify({ title: newChapterTitle.trim() }),
      });
      setNewChapterTitle('');
      await loadData();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to add chapter.');
    }
  }

  async function handleAddLink(e: FormEvent) {
    e.preventDefault();
    if (!activeBatch || !linkTitle.trim() || !linkUrl.trim()) return;
    setError(null);
    try {
      await apiRequest(`/integrations/pw/batches/${activeBatch.id}/links`, {
        method: 'POST',
        body: JSON.stringify({
          subjectId: linkSubjectId || null,
          chapterId: linkChapterId || null,
          itemType: linkType,
          title: linkTitle.trim(),
          externalUrl: linkUrl.trim(),
        }),
      });
      setLinkTitle('');
      setLinkUrl('');
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to save lecture/DPP link.',
      );
    }
  }

  async function handleToggleLinkCompleted(linkId: string, current: boolean) {
    try {
      await apiRequest(`/integrations/pw/links/${linkId}`, {
        method: 'PATCH',
        body: JSON.stringify({ isCompleted: !current }),
      });
      await loadData();
    } catch {
      // ignore
    }
  }

  async function handleUploadMaterialFile(file: File) {
    if (!activeBatch) return;
    setImportingMaterial(true);
    setUploadProgress(0);
    setError(null);
    setSuccess(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('materialCategory', materialCategory);
      if (materialTitle.trim()) fd.append('title', materialTitle.trim());
      if (materialSubjectId) fd.append('subjectId', materialSubjectId);
      if (materialChapterId) fd.append('chapterId', materialChapterId);
      fd.append('rightsAttested', 'true');

      const imported = await uploadWithProgress<{ title: string }>(
        `/integrations/pw/batches/${activeBatch.id}/materials`,
        fd,
        setUploadProgress,
      );
      setMaterialTitle('');
      setSuccess(
        `Imported "${imported.title}" into ${activeBatch.batchName}. Processing for AI Study Tools!`,
      );
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Material upload failed.',
      );
    } finally {
      setImportingMaterial(false);
      setUploadProgress(null);
    }
  }

  async function handleSavePersonalNote(e: FormEvent) {
    e.preventDefault();
    if (!activeBatch || !personalNoteText.trim()) return;
    setImportingMaterial(true);
    setError(null);
    setSuccess(null);
    try {
      const imported = await apiRequest<{ title: string }>(
        `/integrations/pw/batches/${activeBatch.id}/materials`,
        {
          method: 'POST',
          body: JSON.stringify({
            title: materialTitle.trim() || `${activeBatch.batchName} Personal Notes`,
            materialCategory:
              materialCategory === 'TRANSCRIPT' ? 'TRANSCRIPT' : 'PERSONAL_NOTE',
            subjectId: materialSubjectId || undefined,
            chapterId: materialChapterId || undefined,
            contentText: personalNoteText.trim(),
            rightsAttested: true,
          }),
        },
      );
      setPersonalNoteText('');
      setMaterialTitle('');
      setSuccess(`Saved & indexed "${imported.title}" for AI workflows.`);
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to save personal note.',
      );
    } finally {
      setImportingMaterial(false);
    }
  }

  const dppItems = useMemo(() => {
    if (!activeBatch) return { links: [], files: [] };
    return {
      links: activeBatch.links.filter((l) => l.itemType === 'DPP'),
      files: activeBatch.importedMaterials.filter(
        (m) => m.materialCategory === 'DPP_PDF',
      ),
    };
  }, [activeBatch]);

  return (
    <div className="min-h-screen bg-[#071B45] text-white">
      <header className="border-b border-orange-400/25 bg-[#071B45]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <Link to="/integrations" className="flex items-center gap-3">
            <BrandLogoPlaceholder size="sm" />
            <div>
              <div className="text-sm font-bold">{BRAND_IDENTITY.productName}</div>
              <div className="text-[10px] tracking-[0.18em] text-orange-300">
                MY CONNECTED BATCHES • PHYSICS WALLAH
              </div>
            </div>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={activeBatch?.batchUrl || 'https://www.pw.live'}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 px-3.5 py-2 text-xs font-bold text-white"
            >
              Open PW
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <Link
              to="/integrations"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#102C5C] border border-[#C5D7FF]/25 px-3 py-2 text-xs font-semibold text-[#C5D7FF] hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Integrations
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-8 space-y-6">
        {/* Hero & Official API / Zero-Credential Disclosure */}
        <section className="rounded-2xl bg-gradient-to-r from-[#102C5C] via-[#102C5C] to-[#172554] border-2 border-orange-400/45 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-orange-500/20 border border-orange-400/40 px-3 py-1 text-xs font-bold text-orange-200">
              <Sparkles className="h-3.5 w-3.5 text-orange-400" />
              Orange-Blue PW Companion Workspace
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold">
              My Connected Batches (Physics Wallah)
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#C5D7FF] max-w-3xl">
              Organise purchased PW batches, subjects, chapters, lecture links, DPP
              sheets, tests, and import your authorised PW PDF notes, DPP PDFs,
              transcripts, and personal notes into VIDYA × VIGYAN AI.
            </p>
          </div>
          <div className="rounded-xl bg-[#071B45] border border-orange-400/35 px-4 py-3 text-xs space-y-1 max-w-sm">
            <div className="font-bold text-orange-300 flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4 text-orange-400 shrink-0" />
              Official PW API Sync Disabled
            </div>
            <div className="text-[#C5D7FF]">
              {connectorStatus
                ? 'We never ask for PW passwords, OTPs, cookies, or bearer tokens, and never scrape paid streams.'
                : 'Compliant URL linking + authorised file import mode.'}
            </div>
          </div>
        </section>

        {error && (
          <div className="rounded-xl bg-red-500/20 border border-red-400/40 px-4 py-3 text-sm text-red-100">
            {error}
          </div>
        )}
        {success && (
          <div className="rounded-xl bg-emerald-500/20 border border-emerald-400/40 px-4 py-3 text-sm text-emerald-100 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {/* Connect New PW Batch Card */}
        <section className="rounded-2xl bg-[#102C5C] border border-orange-400/35 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Layers className="h-5 w-5 text-orange-400" />
              Connect Physics Wallah Batch
            </h2>
            <a
              href="https://www.pw.live"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-orange-300 hover:underline"
            >
              Open in Physics Wallah <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          <form onSubmit={handleSaveBatch} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="url"
                required
                value={batchUrl}
                onChange={(e) => setBatchUrl(e.target.value)}
                placeholder="PW Batch URL (e.g., https://www.pw.live/study/batches/arjuna-neet-2026)"
                className="flex-1 rounded-xl bg-[#071B45] border border-[#C5D7FF]/30 px-4 py-2.5 text-sm text-white placeholder:text-[#C5D7FF]/55"
              />
              <button
                type="button"
                onClick={() => void handleValidatePwUrl()}
                disabled={validating}
                className="rounded-xl bg-[#071B45] border border-orange-400/60 px-4 py-2.5 text-xs font-bold text-orange-200 hover:bg-orange-500/20 cursor-pointer"
              >
                {validating ? 'Validating...' : 'Validate PW Domain'}
              </button>
            </div>

            {urlValidation && (
              <div
                className={`rounded-xl px-4 py-2.5 text-xs border ${
                  urlValidation.valid
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-100'
                    : 'bg-amber-500/15 border-amber-400/40 text-amber-100'
                }`}
              >
                <strong>{urlValidation.domain}:</strong> {urlValidation.message}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <input
                type="text"
                required
                value={batchName}
                onChange={(e) => setBatchName(e.target.value)}
                placeholder="Batch Name (e.g. Lakshya JEE 2026)"
                className="lg:col-span-2 rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3.5 py-2 text-sm text-white"
              />
              <select
                aria-label="Exam category"
                value={examCategory}
                onChange={(e) => setExamCategory(e.target.value)}
                className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3.5 py-2 text-sm text-white"
              >
                <option value="NEET">NEET</option>
                <option value="JEE">JEE</option>
                <option value="FOUNDATION">Foundation</option>
                <option value="BOARDS">Boards</option>
                <option value="CUET">CUET</option>
                <option value="UPSC">UPSC</option>
                <option value="GATE">GATE</option>
                <option value="OTHER">Other</option>
              </select>
              <input
                type="date"
                aria-label="Start date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
              />
              <input
                type="date"
                aria-label="End date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
              <input
                type="text"
                value={subjectsInput}
                onChange={(e) => setSubjectsInput(e.target.value)}
                placeholder="Subjects (comma separated, e.g., Physics, Chemistry, Mathematics)"
                className="flex-1 rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3.5 py-2 text-sm text-white"
              />
              <button
                type="submit"
                disabled={savingBatch}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-blue-600 hover:opacity-95 px-5 py-2.5 text-sm font-bold text-white cursor-pointer"
              >
                {savingBatch ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Save Batch
              </button>
            </div>
          </form>
        </section>

        {/* Batch Switcher & Detailed Organization */}
        {loading ? (
          <div className="rounded-2xl bg-[#102C5C] p-10 flex items-center justify-center gap-2 text-sm text-[#C5D7FF]">
            <Loader2 className="h-5 w-5 animate-spin text-orange-400" />
            Loading connected PW batches...
          </div>
        ) : batches.length === 0 ? (
          <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-10 text-center space-y-2">
            <BookOpen className="h-10 w-10 text-orange-400 mx-auto" />
            <h2 className="text-lg font-bold">No PW Batches Connected Yet</h2>
            <p className="text-sm text-[#C5D7FF]">
              Paste your official Physics Wallah batch URL above to organise chapters,
              DPPs, and import authorised PDF notes into AI study tools.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Sidebar: My PW Batches */}
            <aside className="lg:col-span-4 space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-orange-300">
                My PW Batches ({batches.length})
              </h2>
              {batches.map((b) => {
                const isSelected = activeBatch?.id === b.id;
                return (
                  <div
                    key={b.id}
                    className={`rounded-2xl p-4 border transition space-y-2.5 ${
                      isSelected
                        ? 'bg-[#102C5C] border-orange-400 shadow-lg'
                        : 'bg-[#102C5C]/70 border-[#C5D7FF]/20 hover:border-orange-400/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[#071B45] px-2.5 py-0.5 text-[10px] font-bold text-orange-300">
                        {b.examCategory}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          b.status === 'CONNECTED'
                            ? 'bg-emerald-500/20 text-emerald-200'
                            : 'bg-slate-500/25 text-slate-200'
                        }`}
                      >
                        {b.status}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedBatchId(b.id)}
                      className="text-left w-full cursor-pointer"
                    >
                      <div className="text-base font-bold text-white hover:text-orange-300">
                        {b.batchName}
                      </div>
                      <div className="text-[11px] text-[#C5D7FF] mt-0.5 flex items-center gap-1.5">
                        <Calendar className="h-3 w-3 text-[#3B82F6]" />
                        {b.startDate
                          ? `${b.startDate.slice(0, 10)} → ${
                              b.endDate?.slice(0, 10) ?? 'Ongoing'
                            }`
                          : 'Self-paced schedule'}
                      </div>
                    </button>

                    {b.progress && (
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] text-[#C5D7FF]">
                          <span>Study Progress</span>
                          <span className="font-bold text-white">
                            {b.progress.completionPercent}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#071B45] overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-orange-500 to-blue-500"
                            style={{ width: `${b.progress.completionPercent}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <a
                        href={b.batchUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-orange-500/20 border border-orange-400/40 px-2.5 py-1 text-[11px] font-semibold text-orange-200 hover:bg-orange-500/30"
                      >
                        Open PW <ExternalLink className="h-3 w-3" />
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleDisconnectBatch(b)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#071B45] px-2.5 py-1 text-[11px] text-[#C5D7FF] hover:text-white cursor-pointer"
                      >
                        <Unlink className="h-3 w-3" />
                        {b.status === 'CONNECTED' ? 'Disconnect' : 'Reconnect'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteBatch(b.id)}
                        aria-label={`Remove ${b.batchName}`}
                        className="ml-auto p-1 text-red-300 hover:text-red-200 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </aside>

            {/* Right Workspace: Selected Batch Organisation */}
            <section className="lg:col-span-8 space-y-5">
              {activeBatch && (
                <>
                  {/* Batch Workspace Navigation Tabs */}
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        ['BATCHES_ORG', 'Subjects & Chapters', BookOpen],
                        ['LECTURES', 'Lectures & Tests', Video],
                        ['IMPORTED_NOTES', 'Imported Notes & AI', FileText],
                        ['DPP_LIBRARY', 'DPP Library', ClipboardCheck],
                        ['REVISION_HISTORY', 'Revision History', History],
                      ] as const
                    ).map(([key, label, Icon]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setActiveTab(key)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer border transition ${
                          activeTab === key
                            ? 'bg-gradient-to-r from-orange-500 to-blue-600 text-white border-transparent'
                            : 'bg-[#102C5C] text-[#C5D7FF] border-[#C5D7FF]/20 hover:text-white'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* TAB 1: Subjects & Chapters */}
                  {activeTab === 'BATCHES_ORG' && (
                    <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-5">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <form
                          onSubmit={handleAddSubject}
                          className="rounded-xl bg-[#071B45] p-4 space-y-2.5 border border-[#C5D7FF]/15"
                        >
                          <div className="text-xs font-bold text-orange-300">
                            Add Batch Subject
                          </div>
                          <input
                            type="text"
                            value={newSubjectName}
                            onChange={(e) => setNewSubjectName(e.target.value)}
                            placeholder="Subject name (e.g. Organic Chemistry)"
                            className="w-full rounded-lg bg-[#102C5C] border border-[#C5D7FF]/25 px-3 py-1.5 text-xs text-white"
                          />
                          <input
                            type="text"
                            value={newSubjectTeacher}
                            onChange={(e) => setNewSubjectTeacher(e.target.value)}
                            placeholder="Faculty / Teacher (optional)"
                            className="w-full rounded-lg bg-[#102C5C] border border-[#C5D7FF]/25 px-3 py-1.5 text-xs text-white"
                          />
                          <button
                            type="submit"
                            className="rounded-lg bg-[#3B82F6] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                          >
                            + Add Subject
                          </button>
                        </form>

                        <form
                          onSubmit={handleAddChapter}
                          className="rounded-xl bg-[#071B45] p-4 space-y-2.5 border border-[#C5D7FF]/15"
                        >
                          <div className="text-xs font-bold text-[#3B82F6]">
                            Add Chapter to Subject
                          </div>
                          <select
                            value={chapterSubjectId}
                            onChange={(e) => setChapterSubjectId(e.target.value)}
                            className="w-full rounded-lg bg-[#102C5C] border border-[#C5D7FF]/25 px-3 py-1.5 text-xs text-white"
                          >
                            <option value="">Choose Subject</option>
                            {activeBatch.subjects.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={newChapterTitle}
                            onChange={(e) => setNewChapterTitle(e.target.value)}
                            placeholder="Chapter title (e.g. Electrostatics)"
                            className="w-full rounded-lg bg-[#102C5C] border border-[#C5D7FF]/25 px-3 py-1.5 text-xs text-white"
                          />
                          <button
                            type="submit"
                            className="rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                          >
                            + Add Chapter
                          </button>
                        </form>
                      </div>

                      <div className="space-y-3">
                        {activeBatch.subjects.map((sub) => (
                          <div
                            key={sub.id}
                            className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/15 p-4 space-y-2"
                          >
                            <div className="flex items-center justify-between">
                              <div className="text-sm font-bold text-white">
                                {sub.name}
                                {sub.teacherName && (
                                  <span className="ml-2 text-xs font-normal text-[#C5D7FF]">
                                    ({sub.teacherName})
                                  </span>
                                )}
                              </div>
                              <span className="text-[11px] text-orange-300">
                                {sub.chapters.length} chapter(s)
                              </span>
                            </div>
                            {sub.chapters.length > 0 ? (
                              <div className="flex flex-wrap gap-2 pt-1">
                                {sub.chapters.map((ch) => (
                                  <span
                                    key={ch.id}
                                    className="rounded-lg bg-[#102C5C] border border-[#3B82F6]/30 px-2.5 py-1 text-xs text-white"
                                  >
                                    {ch.title}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <p className="text-xs text-[#C5D7FF]/70">
                                No chapters added yet.
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* TAB 2: Lectures, Tests & DPP URLs */}
                  {activeTab === 'LECTURES' && (
                    <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-4">
                      <form
                        onSubmit={handleAddLink}
                        className="rounded-xl bg-[#071B45] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end"
                      >
                        <select
                          value={linkType}
                          onChange={(e) =>
                            setLinkType(e.target.value as BatchLinkItemType)
                          }
                          className="rounded-lg bg-[#102C5C] border border-[#C5D7FF]/25 px-2.5 py-2 text-xs text-white"
                        >
                          <option value="LECTURE">Lecture URL</option>
                          <option value="DPP">DPP Reference</option>
                          <option value="TEST">Test Reference</option>
                          <option value="NOTE">Notes Link</option>
                        </select>
                        <select
                          value={linkSubjectId}
                          onChange={(e) => setLinkSubjectId(e.target.value)}
                          className="rounded-lg bg-[#102C5C] border border-[#C5D7FF]/25 px-2.5 py-2 text-xs text-white"
                        >
                          <option value="">Subject (Opt.)</option>
                          {activeBatch.subjects.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                        <select
                          value={linkChapterId}
                          onChange={(e) => setLinkChapterId(e.target.value)}
                          className="rounded-lg bg-[#102C5C] border border-[#C5D7FF]/25 px-2.5 py-2 text-xs text-white"
                        >
                          <option value="">Chapter (Opt.)</option>
                          {activeBatch.subjects
                            .flatMap((s) => s.chapters)
                            .map((ch) => (
                              <option key={ch.id} value={ch.id}>
                                {ch.title}
                              </option>
                            ))}
                        </select>
                        <input
                          type="text"
                          required
                          value={linkTitle}
                          onChange={(e) => setLinkTitle(e.target.value)}
                          placeholder="Title (e.g. Lec 01 Gauss Law)"
                          className="rounded-lg bg-[#102C5C] border border-[#C5D7FF]/25 px-2.5 py-2 text-xs text-white"
                        />
                        <input
                          type="url"
                          required
                          value={linkUrl}
                          onChange={(e) => setLinkUrl(e.target.value)}
                          placeholder="https://www.pw.live/..."
                          className="rounded-lg bg-[#102C5C] border border-[#C5D7FF]/25 px-2.5 py-2 text-xs text-white"
                        />
                        <button
                          type="submit"
                          className="rounded-lg bg-orange-500 hover:bg-orange-600 px-3 py-2 text-xs font-bold text-white cursor-pointer"
                        >
                          + Save Link
                        </button>
                      </form>

                      <div className="space-y-2">
                        {activeBatch.links.length === 0 ? (
                          <p className="text-xs text-[#C5D7FF]">
                            Add PW lecture URLs, DPP sheets, or test links above to
                            organise your study checklist.
                          </p>
                        ) : (
                          activeBatch.links.map((item) => (
                            <div
                              key={item.id}
                              className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/15 p-3.5 flex items-center justify-between gap-3"
                            >
                              <label className="flex items-center gap-3 cursor-pointer flex-1">
                                <input
                                  type="checkbox"
                                  checked={item.isCompleted}
                                  onChange={() =>
                                    void handleToggleLinkCompleted(
                                      item.id,
                                      item.isCompleted,
                                    )
                                  }
                                  className="h-4 w-4 accent-orange-500"
                                />
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className="rounded bg-orange-500/20 px-1.5 py-0.5 text-[10px] font-bold text-orange-300">
                                      {item.itemType}
                                    </span>
                                    <span
                                      className={`text-sm font-semibold ${
                                        item.isCompleted
                                          ? 'line-through text-[#C5D7FF]/60'
                                          : 'text-white'
                                      }`}
                                    >
                                      {item.title}
                                    </span>
                                  </div>
                                </div>
                              </label>
                              <div className="flex flex-wrap items-center gap-2">
                                {item.itemType === 'LECTURE' && (
                                  <Link
                                    to={`/lectures?filter=PW&linkId=${item.id}`}
                                    className="inline-flex items-center gap-1 rounded-lg bg-[#F98F08] px-2.5 py-1.5 text-xs font-extrabold text-[#00205C] hover:bg-[#fb9f2b]"
                                  >
                                    Study Player + Timer →
                                  </Link>
                                )}
                                <a
                                  href={item.externalUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#102C5C] px-2.5 py-1.5 text-xs font-semibold text-orange-300 hover:text-white"
                                >
                                  Open PW <ExternalLink className="h-3 w-3" />
                                </a>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 3: Imported Notes & Authorised File Import + Gemini AI */}
                  {activeTab === 'IMPORTED_NOTES' && (
                    <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-5">
                      <div className="rounded-xl bg-[#071B45] border border-orange-400/35 p-4 space-y-3">
                        <h3 className="text-sm font-bold text-white flex items-center gap-2">
                          <FileUp className="h-4 w-4 text-orange-400" />
                          Import Authorised PW Study Materials
                        </h3>
                        <p className="text-xs text-[#C5D7FF]">
                          Upload your own downloaded PW PDF notes, DPP PDFs, DOCX, TXT,
                          permitted lecture transcripts, or create personal notes to unlock
                          AI Short Notes, Detailed Notes, Mind Maps, Flashcards,
                          MCQs, Practice Tests, Revision Sheets &amp; Doubt Tutor.
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                          <select
                            value={materialCategory}
                            onChange={(e) =>
                              setMaterialCategory(
                                e.target.value as ImportedMaterialCategory,
                              )
                            }
                            className="rounded-lg bg-[#102C5C] border border-[#C5D7FF]/25 px-2.5 py-2 text-xs text-white"
                          >
                            <option value="PW_PDF_NOTES">PW PDF Notes</option>
                            <option value="DPP_PDF">DPP PDF</option>
                            <option value="STUDY_MATERIAL">Study Material</option>
                            <option value="TRANSCRIPT">Permitted Transcript</option>
                            <option value="PERSONAL_NOTE">Personal Note</option>
                          </select>
                          <select
                            value={materialSubjectId}
                            onChange={(e) => setMaterialSubjectId(e.target.value)}
                            className="rounded-lg bg-[#102C5C] border border-[#C5D7FF]/25 px-2.5 py-2 text-xs text-white"
                          >
                            <option value="">Subject (Opt.)</option>
                            {activeBatch.subjects.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                          <select
                            value={materialChapterId}
                            onChange={(e) => setMaterialChapterId(e.target.value)}
                            className="rounded-lg bg-[#102C5C] border border-[#C5D7FF]/25 px-2.5 py-2 text-xs text-white"
                          >
                            <option value="">Chapter (Opt.)</option>
                            {activeBatch.subjects
                              .flatMap((s) => s.chapters)
                              .map((ch) => (
                                <option key={ch.id} value={ch.id}>
                                  {ch.title}
                                </option>
                              ))}
                          </select>
                          <input
                            type="text"
                            value={materialTitle}
                            onChange={(e) => setMaterialTitle(e.target.value)}
                            placeholder="Material title (optional)"
                            className="rounded-lg bg-[#102C5C] border border-[#C5D7FF]/25 px-2.5 py-2 text-xs text-white"
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <label className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-blue-600 px-4 py-2 text-xs font-bold text-white cursor-pointer">
                            <FileUp className="h-4 w-4" />
                            Upload PDF / DOCX / TXT / Transcript
                            <input
                              type="file"
                              accept=".pdf,.docx,.pptx,.txt,.vtt,.srt"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) void handleUploadMaterialFile(file);
                              }}
                            />
                          </label>
                          {uploadProgress !== null && (
                            <span className="text-xs text-orange-300 font-bold">
                              Uploading {uploadProgress}%
                            </span>
                          )}
                        </div>

                        <form onSubmit={handleSavePersonalNote} className="space-y-2 pt-2">
                          <textarea
                            rows={3}
                            value={personalNoteText}
                            onChange={(e) => setPersonalNoteText(e.target.value)}
                            placeholder="Or write/paste personal PW lecture notes or permitted transcript..."
                            className="w-full rounded-xl bg-[#102C5C] border border-[#C5D7FF]/25 px-3 py-2 text-xs text-white"
                          />
                          <button
                            type="submit"
                            disabled={importingMaterial || !personalNoteText.trim()}
                            className="rounded-lg bg-[#3B82F6] px-4 py-2 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
                          >
                            Save Personal Note &amp; Index for AI
                          </button>
                        </form>
                      </div>

                      <div className="space-y-3">
                        <h3 className="text-sm font-bold text-white">
                          Imported Batch Materials ({activeBatch.importedMaterials.length})
                        </h3>
                        {activeBatch.importedMaterials.map((mat) => (
                          <article
                            key={mat.id}
                            className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/15 p-4 space-y-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-2 text-[11px]">
                                  <span className="rounded bg-orange-500/20 px-2 py-0.5 font-bold text-orange-300">
                                    {mat.materialCategory}
                                  </span>
                                  {mat.subjectName && (
                                    <span className="text-[#C5D7FF]">
                                      {mat.subjectName}
                                      {mat.chapterTitle ? ` • ${mat.chapterTitle}` : ''}
                                    </span>
                                  )}
                                </div>
                                <Link
                                  to={`/resources/${mat.resourceId}`}
                                  className="mt-1 block text-sm font-bold text-white hover:text-orange-300"
                                >
                                  {mat.title}
                                </Link>
                              </div>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                  mat.processingStatus === 'INDEXED'
                                    ? 'bg-emerald-500/20 text-emerald-200'
                                    : 'bg-blue-500/20 text-blue-200'
                                }`}
                              >
                                {mat.processingStatus}
                              </span>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                              <Link
                                to={`/ai/notes?resourceId=${mat.resourceId}&format=VERY_SHORT`}
                                className="rounded-lg bg-[#102C5C] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#3B82F6]"
                              >
                                Short Notes
                              </Link>
                              <Link
                                to={`/ai/notes?resourceId=${mat.resourceId}&format=DETAILED`}
                                className="rounded-lg bg-[#102C5C] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#3B82F6]"
                              >
                                Detailed Notes
                              </Link>
                              <Link
                                to={`/ai/notes?resourceId=${mat.resourceId}&format=LAST_MINUTE_REVISION`}
                                className="rounded-lg bg-[#102C5C] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#3B82F6]"
                              >
                                Revision Sheet
                              </Link>
                              <Link
                                to={`/ai/mind-maps?resourceId=${mat.resourceId}`}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#102C5C] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#3B82F6]"
                              >
                                <Network className="h-3 w-3" /> Mind Map
                              </Link>
                              <Link
                                to={`/ai/flashcards?resourceId=${mat.resourceId}`}
                                className="rounded-lg bg-[#102C5C] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#3B82F6]"
                              >
                                Flashcards
                              </Link>
                              <Link
                                to={`/ai/quizzes?resourceId=${mat.resourceId}&qType=MCQ_SINGLE`}
                                className="rounded-lg bg-[#102C5C] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#3B82F6]"
                              >
                                MCQs &amp; Practice Tests
                              </Link>
                              <Link
                                to={`/ai/tutor?resourceId=${mat.resourceId}`}
                                className="inline-flex items-center gap-1 rounded-lg bg-orange-500/20 px-2.5 py-1 text-[11px] font-semibold text-orange-200 hover:bg-orange-500/30"
                              >
                                <MessageSquare className="h-3 w-3" /> Doubt Explanations
                              </Link>
                            </div>
                          </article>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* TAB 4: DPP Library */}
                  {activeTab === 'DPP_LIBRARY' && (
                    <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-4">
                      <h3 className="text-base font-bold text-white">
                        DPP Library ({dppItems.links.length + dppItems.files.length})
                      </h3>
                      {dppItems.links.length === 0 && dppItems.files.length === 0 ? (
                        <p className="text-xs text-[#C5D7FF]">
                          No DPPs added yet. Add a DPP reference in &ldquo;Lectures
                          &amp; Tests&rdquo; or upload a DPP PDF in &ldquo;Imported
                          Notes &amp; AI&rdquo;.
                        </p>
                      ) : (
                        <div className="space-y-2.5">
                          {dppItems.files.map((f) => (
                            <div
                              key={f.id}
                              className="rounded-xl bg-[#071B45] p-3.5 flex items-center justify-between gap-3"
                            >
                              <div>
                                <div className="text-xs font-bold text-orange-300">
                                  DPP PDF • {f.processingStatus}
                                </div>
                                <Link
                                  to={`/resources/${f.resourceId}`}
                                  className="text-sm font-bold text-white hover:underline"
                                >
                                  {f.title}
                                </Link>
                              </div>
                              <Link
                                to={`/ai/quizzes?resourceId=${f.resourceId}&qType=MCQ_SINGLE`}
                                className="rounded-lg bg-[#3B82F6] px-3 py-1.5 text-xs font-bold text-white"
                              >
                                Practice AI MCQs
                              </Link>
                            </div>
                          ))}
                          {dppItems.links.map((l) => (
                            <div
                              key={l.id}
                              className="rounded-xl bg-[#071B45] p-3.5 flex items-center justify-between gap-3"
                            >
                              <span className="text-sm font-semibold text-white">
                                {l.title}
                              </span>
                              <a
                                href={l.externalUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-xs font-bold text-orange-300 hover:underline"
                              >
                                Open DPP in PW ↗
                              </a>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 5: Revision History */}
                  {activeTab === 'REVISION_HISTORY' && (
                    <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 space-y-4">
                      <h3 className="text-base font-bold text-white">
                        Revision History ({activeBatch.revisionHistory.length})
                      </h3>
                      {activeBatch.revisionHistory.length === 0 ? (
                        <p className="text-xs text-[#C5D7FF]">
                          Generate AI Notes, Flashcards, Quizzes, or Revision Sheets
                          from your imported PW materials to track revision history here.
                        </p>
                      ) : (
                        <div className="space-y-2.5">
                          {activeBatch.revisionHistory.map((item) => (
                            <div
                              key={item.id}
                              className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/15 p-3.5 flex items-center justify-between gap-3"
                            >
                              <div>
                                <div className="text-xs font-bold text-orange-300">
                                  {item.subtitle}
                                </div>
                                <div className="text-sm font-bold text-white">
                                  {item.title}
                                </div>
                              </div>
                              <span className="text-[11px] text-[#C5D7FF]">
                                {item.createdAt.slice(0, 10)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
