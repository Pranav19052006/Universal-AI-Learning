import {
  type LearningResourceDTO,
  type ResourceFolderDTO,
  type ResourceTaxonomyOptions,
} from '@universal-ai-learning/shared';
import {
  Bookmark,
  BookOpen,
  Download,
  ExternalLink,
  FileText,
  FolderPlus,
  Grid,
  Link2,
  List,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  UploadCloud,
  Youtube,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useState,
  type DragEvent,
  type FormEvent,
} from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { ImportLearningMaterialPanel } from '../components/ImportLearningMaterialPanel';
import { usePageMeta } from '../hooks/usePageMeta';
import {
  ApiClientError,
  apiRequest,
  fetchAuthorizedBlob,
  uploadWithProgress,
} from '../lib/apiClient';

type CreatePanelMode = 'NONE' | 'IMPORT' | 'UPLOAD' | 'LINK' | 'NOTE' | 'FOLDER';

export function ResourcesPage() {
  usePageMeta(
    'My Learning Library',
    'Import YouTube or coaching lectures, upload documents, search by subject/course/platform, and launch AI notes & quizzes.',
  );

  const [resources, setResources] = useState<LearningResourceDTO[]>([]);
  const [folders, setFolders] = useState<ResourceFolderDTO[]>([]);
  const [taxonomy, setTaxonomy] = useState<ResourceTaxonomyOptions>({
    subjects: [],
    exams: [],
    chapters: [],
    topics: [],
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'GRID' | 'LIST'>('GRID');

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [platformFilter, setPlatformFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [examFilter, setExamFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [folderFilter, setFolderFilter] = useState('');
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);

  const [panelMode, setPanelMode] = useState<CreatePanelMode>('NONE');
  const [isDragging, setIsDragging] = useState(false);

  // Upload state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadDesc, setUploadDesc] = useState('');
  const [uploadFolderId, setUploadFolderId] = useState('');
  const [uploadSubjectId, setUploadSubjectId] = useState('');
  const [uploadExamId, setUploadExamId] = useState('');
  const [uploadChapterId, setUploadChapterId] = useState('');
  const [uploadTags, setUploadTags] = useState('');
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [duplicateConflict, setDuplicateConflict] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // External link state
  const [linkUrl, setLinkUrl] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkDesc, setLinkDesc] = useState('');

  // Personal note / book reference state
  const [noteTitle, setNoteTitle] = useState('');
  const [noteType, setNoteType] = useState<'PERSONAL_NOTE' | 'BOOK_REFERENCE'>(
    'PERSONAL_NOTE',
  );
  const [noteContent, setNoteContent] = useState('');
  const [bookAuthor, setBookAuthor] = useState('');

  // Folder state
  const [newFolderName, setNewFolderName] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      if (typeFilter) params.set('type', typeFilter);
      if (platformFilter) params.set('platform', platformFilter);
      if (subjectFilter) params.set('subjectId', subjectFilter);
      if (examFilter) params.set('examId', examFilter);
      if (statusFilter) params.set('status', statusFilter);
      if (folderFilter) params.set('folderId', folderFilter);
      if (bookmarkedOnly) params.set('bookmarked', 'true');

      const [resList, folderList, tax] = await Promise.all([
        apiRequest<LearningResourceDTO[]>(`/resources?${params.toString()}`),
        apiRequest<ResourceFolderDTO[]>('/folders'),
        apiRequest<ResourceTaxonomyOptions>('/resources/taxonomy'),
      ]);

      setResources(resList);
      setFolders(folderList);
      setTaxonomy(tax);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to load your study resources right now. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  }, [
    bookmarkedOnly,
    examFilter,
    folderFilter,
    platformFilter,
    searchQuery,
    statusFilter,
    subjectFilter,
    typeFilter,
  ]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadData();
    }, 180);
    return () => window.clearTimeout(t);
  }, [loadData]);

  // Poll while any resource is QUEUED or PROCESSING
  useEffect(() => {
    const hasPending = resources.some(
      (r) =>
        r.processingStatus === 'QUEUED' || r.processingStatus === 'PROCESSING',
    );
    if (!hasPending) return;
    const interval = window.setInterval(() => {
      void loadData();
    }, 2500);
    return () => window.clearInterval(interval);
  }, [loadData, resources]);

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setSelectedFile(file);
      setPanelMode('UPLOAD');
      setDuplicateConflict(false);
      setActionError(null);
    }
  }

  async function submitUpload(allowDuplicate = false) {
    if (!selectedFile) {
      setActionError('Please choose or drop a file first.');
      return;
    }
    setActionError(null);
    setActionSuccess(null);
    setDuplicateConflict(false);
    setUploadProgress(0);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      if (uploadTitle.trim()) formData.append('title', uploadTitle.trim());
      if (uploadDesc.trim()) formData.append('description', uploadDesc.trim());
      if (uploadFolderId) formData.append('folderId', uploadFolderId);
      if (uploadSubjectId) formData.append('subjectId', uploadSubjectId);
      if (uploadExamId) formData.append('examId', uploadExamId);
      if (uploadChapterId) formData.append('chapterId', uploadChapterId);
      if (uploadTags.trim()) formData.append('tags', uploadTags.trim());
      if (allowDuplicate) formData.append('allowDuplicate', 'true');

      const created = await uploadWithProgress<LearningResourceDTO>(
        '/resources/upload',
        formData,
        setUploadProgress,
      );
      setActionSuccess(
        `Uploaded "${created.title}". Processing pipeline started (${created.processingStatus}).`,
      );
      setSelectedFile(null);
      setUploadTitle('');
      setUploadDesc('');
      setUploadTags('');
      setUploadProgress(null);
      setPanelMode('NONE');
      await loadData();
    } catch (err) {
      setUploadProgress(null);
      if (err instanceof ApiClientError && err.status === 409) {
        setDuplicateConflict(true);
      }
      setActionError(
        err instanceof ApiClientError ? err.message : 'File upload failed',
      );
    }
  }

  async function handleSubmitLink(e: FormEvent) {
    e.preventDefault();
    setActionError(null);
    setActionSuccess(null);
    try {
      const created = await apiRequest<LearningResourceDTO>('/resources/external', {
        method: 'POST',
        body: JSON.stringify({
          url: linkUrl.trim(),
          title: linkTitle.trim() || undefined,
          description: linkDesc.trim() || undefined,
          folderId: uploadFolderId || null,
          subjectId: uploadSubjectId || null,
          examId: uploadExamId || null,
        }),
      });
      setActionSuccess(`Saved link "${created.title}".`);
      setLinkUrl('');
      setLinkTitle('');
      setLinkDesc('');
      setPanelMode('NONE');
      await loadData();
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : 'Failed to save link');
    }
  }

  async function handleSubmitNote(e: FormEvent) {
    e.preventDefault();
    setActionError(null);
    setActionSuccess(null);
    try {
      const created = await apiRequest<LearningResourceDTO>('/resources/note', {
        method: 'POST',
        body: JSON.stringify({
          title: noteTitle.trim(),
          resourceType: noteType,
          contentText: noteContent.trim() || undefined,
          author: bookAuthor.trim() || undefined,
          folderId: uploadFolderId || null,
          subjectId: uploadSubjectId || null,
          examId: uploadExamId || null,
        }),
      });
      setActionSuccess(`Saved "${created.title}".`);
      setNoteTitle('');
      setNoteContent('');
      setBookAuthor('');
      setPanelMode('NONE');
      await loadData();
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : 'Failed to save note');
    }
  }

  async function handleCreateFolder(e: FormEvent) {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    setActionError(null);
    try {
      await apiRequest<ResourceFolderDTO>('/folders', {
        method: 'POST',
        body: JSON.stringify({ name: newFolderName.trim() }),
      });
      setNewFolderName('');
      setPanelMode('NONE');
      await loadData();
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : 'Unable to create folder');
    }
  }

  async function handleDeleteResource(id: string) {
    try {
      await apiRequest(`/resources/${id}`, { method: 'DELETE' });
      await loadData();
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : 'Delete failed');
    }
  }

  async function handleRetryResource(id: string) {
    setActionError(null);
    setActionSuccess(null);
    try {
      await apiRequest(`/resources/${id}/retry`, { method: 'POST' });
      setActionSuccess('Reprocessing started for selected resource.');
      await loadData();
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : 'Retry failed');
    }
  }

  async function handleToggleBookmark(r: LearningResourceDTO) {
    try {
      await apiRequest(`/resources/${r.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isBookmarked: !r.isBookmarked }),
      });
      await loadData();
    } catch {
      // ignore
    }
  }

  async function handleDownload(r: LearningResourceDTO) {
    try {
      const blob = await fetchAuthorizedBlob(`/resources/${r.id}/download`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = r.file?.originalFilename ?? `${r.title}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Download failed.');
    }
  }

  return (
    <AppShell
      surface="navy"
      title="Resource Library"
      subtitle="Import YouTube or coaching lectures, upload PDFs/PPTX/DOCX/images with OCR, and organise by subject or chapter."
      headerSlot={
        <div className="flex items-center gap-2 text-xs">
          <Link
            to="/lectures"
            className="rounded-xl bg-[#F98F08] px-3 py-1.5 font-bold text-[#00205C]"
          >
            Lecture Player Hub
          </Link>
          <Link
            to="/study-tracker"
            className="rounded-xl border border-white/25 px-3 py-1.5 text-[#C7DCFF] hover:text-white"
          >
            Study Tracker
          </Link>
        </div>
      }
    >
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Top Action Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold">
              My Learning Library
            </h1>
            <p className="mt-1 text-sm text-[#C5D7FF]">
              Import YouTube &amp; coaching lectures, upload PDFs/DOCX/PPTX/TXT, filter by
              subject, course &amp; platform, and launch AI study workflows.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setPanelMode(panelMode === 'IMPORT' ? 'NONE' : 'IMPORT')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#3B82F6] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-600 cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              Import Lecture URL
            </button>
            <button
              type="button"
              onClick={() => setPanelMode(panelMode === 'UPLOAD' ? 'NONE' : 'UPLOAD')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#102C5C] border border-[#C5D7FF]/25 px-4 py-2.5 text-sm font-semibold text-white hover:border-[#3B82F6] cursor-pointer"
            >
              <UploadCloud className="h-4 w-4 text-[#3B82F6]" />
              Upload Document
            </button>
            <button
              type="button"
              onClick={() => setPanelMode(panelMode === 'LINK' ? 'NONE' : 'LINK')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#102C5C] border border-[#C5D7FF]/25 px-4 py-2.5 text-sm font-semibold text-white hover:border-[#3B82F6] cursor-pointer"
            >
              <Link2 className="h-4 w-4 text-[#3B82F6]" />
              Add URL / YouTube
            </button>
            <button
              type="button"
              onClick={() => setPanelMode(panelMode === 'NOTE' ? 'NONE' : 'NOTE')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#102C5C] border border-[#C5D7FF]/25 px-4 py-2.5 text-sm font-semibold text-white hover:border-[#3B82F6] cursor-pointer"
            >
              <Plus className="h-4 w-4 text-[#3B82F6]" />
              New Note / Book
            </button>
            <button
              type="button"
              onClick={() => setPanelMode(panelMode === 'FOLDER' ? 'NONE' : 'FOLDER')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#102C5C] border border-[#C5D7FF]/25 px-4 py-2.5 text-sm font-semibold text-white hover:border-[#3B82F6] cursor-pointer"
            >
              <FolderPlus className="h-4 w-4 text-[#3B82F6]" />
              New Folder
            </button>
          </div>
        </div>

        {/* Drag-and-Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-2xl border-2 border-dashed p-6 text-center transition ${
            isDragging
              ? 'border-[#3B82F6] bg-[#3B82F6]/15'
              : 'border-[#C5D7FF]/30 bg-[#102C5C]/50'
          }`}
        >
          <UploadCloud className="h-8 w-8 text-[#3B82F6] mx-auto" />
          <p className="mt-2 text-sm font-semibold text-white">
            Drag &amp; drop PDF, DOCX, PPTX, TXT, or scanned images here
          </p>
          <p className="mt-1 text-xs text-[#C5D7FF]">
            Max configurable size: 25 MB • Async text extraction &amp; OCR pipeline
          </p>
          <label className="mt-3 inline-block rounded-xl bg-[#071B45] border border-[#C5D7FF]/30 px-4 py-2 text-xs font-semibold text-[#C5D7FF] hover:text-white cursor-pointer">
            Choose File from Computer
            <input
              type="file"
              accept=".pdf,.docx,.pptx,.txt,.png,.jpg,.jpeg,.webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setSelectedFile(file);
                  setPanelMode('UPLOAD');
                  setDuplicateConflict(false);
                }
              }}
            />
          </label>
        </div>

        {actionSuccess && (
          <div className="rounded-xl bg-emerald-500/20 border border-emerald-400/40 px-4 py-3 text-sm text-emerald-100">
            {actionSuccess}
          </div>
        )}

        {actionError && (
          <div className="rounded-xl bg-red-500/20 border border-red-400/40 px-4 py-3 text-sm text-red-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span>{actionError}</span>
            {duplicateConflict && (
              <button
                type="button"
                onClick={() => void submitUpload(true)}
                className="rounded-lg bg-white text-[#071B45] px-3 py-1 text-xs font-bold cursor-pointer self-start"
              >
                Upload Anyway (Allow Duplicate)
              </button>
            )}
          </div>
        )}

        {/* Active Creation Panels */}
        {panelMode === 'IMPORT' && (
          <ImportLearningMaterialPanel
            taxonomy={taxonomy}
            folders={folders}
            onImported={async () => {
              await loadData();
            }}
          />
        )}

        {panelMode === 'UPLOAD' && (
          <section className="rounded-2xl bg-white text-[#071B45] p-6 space-y-4">
            <h2 className="text-lg font-bold">Upload Document Resource</h2>
            <p className="text-xs text-[#102C5C]">
              Selected file: <strong>{selectedFile?.name ?? 'None selected'}</strong>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <input
                type="text"
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="Resource title (defaults to filename)"
                className="rounded-xl border border-[#C5D7FF] px-3.5 py-2 text-sm"
              />
              <select
                value={uploadFolderId}
                onChange={(e) => setUploadFolderId(e.target.value)}
                className="rounded-xl border border-[#C5D7FF] px-3.5 py-2 text-sm bg-white"
              >
                <option value="">No Folder</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
              <select
                value={uploadSubjectId}
                onChange={(e) => setUploadSubjectId(e.target.value)}
                className="rounded-xl border border-[#C5D7FF] px-3.5 py-2 text-sm bg-white"
              >
                <option value="">Select Subject (Optional)</option>
                {taxonomy.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <select
                value={uploadExamId}
                onChange={(e) => setUploadExamId(e.target.value)}
                className="rounded-xl border border-[#C5D7FF] px-3.5 py-2 text-sm bg-white"
              >
                <option value="">Select Exam / Course (Optional)</option>
                {taxonomy.exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                  </option>
                ))}
              </select>
              <select
                value={uploadChapterId}
                onChange={(e) => setUploadChapterId(e.target.value)}
                className="rounded-xl border border-[#C5D7FF] px-3.5 py-2 text-sm bg-white"
              >
                <option value="">Select Chapter (Optional)</option>
                {taxonomy.chapters.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.title}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={uploadTags}
                onChange={(e) => setUploadTags(e.target.value)}
                placeholder="Tags (comma separated)"
                className="rounded-xl border border-[#C5D7FF] px-3.5 py-2 text-sm"
              />
            </div>
            <textarea
              rows={2}
              value={uploadDesc}
              onChange={(e) => setUploadDesc(e.target.value)}
              placeholder="Short description (optional)"
              className="w-full rounded-xl border border-[#C5D7FF] px-3.5 py-2 text-sm"
            />
            {uploadProgress !== null && (
              <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
                <div
                  className="bg-[#3B82F6] h-full transition-all"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            )}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => void submitUpload(false)}
                className="rounded-xl bg-[#3B82F6] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-600 cursor-pointer"
              >
                Start Upload &amp; Process
              </button>
              <button
                type="button"
                onClick={() => setPanelMode('NONE')}
                className="rounded-xl border border-[#C5D7FF] px-4 py-2.5 text-sm font-semibold text-[#102C5C] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </section>
        )}

        {panelMode === 'LINK' && (
          <form
            onSubmit={handleSubmitLink}
            className="rounded-2xl bg-white text-[#071B45] p-6 space-y-3"
          >
            <h2 className="text-lg font-bold">Add YouTube or Educational Website Link</h2>
            <p className="text-xs text-[#102C5C]">
              Retrieves public metadata/transcripts only when legally &amp; technically
              accessible without bypassing paywalls or DRM.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="url"
                required
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="rounded-xl border border-[#C5D7FF] px-3.5 py-2 text-sm"
              />
              <input
                type="text"
                value={linkTitle}
                onChange={(e) => setLinkTitle(e.target.value)}
                placeholder="Custom title (optional)"
                className="rounded-xl border border-[#C5D7FF] px-3.5 py-2 text-sm"
              />
            </div>
            <input
              type="text"
              value={linkDesc}
              onChange={(e) => setLinkDesc(e.target.value)}
              placeholder="Notes or summary (optional)"
              className="w-full rounded-xl border border-[#C5D7FF] px-3.5 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#3B82F6] px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
            >
              Save Learning Link
            </button>
          </form>
        )}

        {panelMode === 'NOTE' && (
          <form
            onSubmit={handleSubmitNote}
            className="rounded-2xl bg-white text-[#071B45] p-6 space-y-3"
          >
            <h2 className="text-lg font-bold">Create Study Note or Book Reference</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={noteType}
                onChange={(e) =>
                  setNoteType(e.target.value as 'PERSONAL_NOTE' | 'BOOK_REFERENCE')
                }
                className="rounded-xl border border-[#C5D7FF] px-3.5 py-2 text-sm bg-white"
              >
                <option value="PERSONAL_NOTE">Personal Study Note</option>
                <option value="BOOK_REFERENCE">Book / Reference Material</option>
              </select>
              <input
                type="text"
                required
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Title"
                className="rounded-xl border border-[#C5D7FF] px-3.5 py-2 text-sm sm:col-span-2"
              />
            </div>
            {noteType === 'BOOK_REFERENCE' && (
              <input
                type="text"
                value={bookAuthor}
                onChange={(e) => setBookAuthor(e.target.value)}
                placeholder="Author / Edition"
                className="w-full rounded-xl border border-[#C5D7FF] px-3.5 py-2 text-sm"
              />
            )}
            <textarea
              rows={4}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="Write your notes or key chapter takeaways..."
              className="w-full rounded-xl border border-[#C5D7FF] px-3.5 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#3B82F6] px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
            >
              Save Resource
            </button>
          </form>
        )}

        {panelMode === 'FOLDER' && (
          <form
            onSubmit={handleCreateFolder}
            className="rounded-2xl bg-white text-[#071B45] p-6 flex flex-col sm:flex-row gap-3"
          >
            <input
              type="text"
              required
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Folder name (e.g., Physics Optics, GATE OS)"
              className="flex-1 rounded-xl border border-[#C5D7FF] px-3.5 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#3B82F6] px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
            >
              Create Folder
            </button>
          </form>
        )}

        {/* Search, Filters & View Toggle */}
        <section className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="flex flex-wrap gap-2 flex-1">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="h-4 w-4 text-[#C5D7FF] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, notes, or extracted text..."
                className="w-full rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 pl-9 pr-3 py-2 text-sm text-white"
              />
            </div>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
            >
              <option value="">All Types</option>
              <option value="PDF">PDF</option>
              <option value="DOCX">DOCX</option>
              <option value="PPTX">PPTX</option>
              <option value="TXT">TXT</option>
              <option value="IMAGE">Image (OCR)</option>
              <option value="PERSONAL_NOTE">Study Notes</option>
              <option value="YOUTUBE_LINK">YouTube Links</option>
              <option value="WEBSITE_LINK">Web Links</option>
              <option value="BOOK_REFERENCE">Books</option>
            </select>

            <select
              aria-label="Filter by platform"
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
              className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
            >
              <option value="">All Platforms</option>
              <option value="YOUTUBE">YouTube</option>
              <option value="COACHING_BATCH">Coaching / Batch</option>
              <option value="EDUCATIONAL_WEB">Educational Web</option>
            </select>

            <select
              aria-label="Filter by subject"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
            >
              <option value="">All Subjects</option>
              {taxonomy.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by course or exam"
              value={examFilter}
              onChange={(e) => setExamFilter(e.target.value)}
              className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
            >
              <option value="">All Courses / Exams</option>
              {taxonomy.exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
            >
              <option value="">All Statuses</option>
              <option value="INDEXED">Indexed</option>
              <option value="PROCESSING">Processing</option>
              <option value="QUEUED">Queued</option>
              <option value="FAILED">Failed / OCR Needed</option>
            </select>

            <select
              value={folderFilter}
              onChange={(e) => setFolderFilter(e.target.value)}
              className="rounded-xl bg-[#071B45] border border-[#C5D7FF]/25 px-3 py-2 text-sm text-white"
            >
              <option value="">All Folders</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.resourceCount})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setBookmarkedOnly((prev) => !prev)}
              className={`rounded-xl px-3 py-2 text-xs font-semibold border cursor-pointer ${
                bookmarkedOnly
                  ? 'bg-[#3B82F6] border-[#3B82F6] text-white'
                  : 'bg-[#071B45] border-[#C5D7FF]/25 text-[#C5D7FF]'
              }`}
            >
              Bookmarked
            </button>
          </div>

          <div className="flex items-center gap-1 self-end lg:self-center">
            <button
              type="button"
              onClick={() => setViewMode('GRID')}
              aria-label="Grid view"
              className={`p-2 rounded-lg cursor-pointer ${
                viewMode === 'GRID' ? 'bg-[#3B82F6] text-white' : 'text-[#C5D7FF]'
              }`}
            >
              <Grid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('LIST')}
              aria-label="List view"
              className={`p-2 rounded-lg cursor-pointer ${
                viewMode === 'LIST' ? 'bg-[#3B82F6] text-white' : 'text-[#C5D7FF]'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </section>

        {/* Resource List / Grid */}
        {loading ? (
          <div className="rounded-2xl bg-[#102C5C] p-12 flex items-center justify-center gap-3 text-sm text-[#C5D7FF]">
            <Loader2 className="h-5 w-5 animate-spin text-[#3B82F6]" />
            <span>Loading your resource library...</span>
          </div>
        ) : error ? (
          <div className="rounded-2xl bg-amber-500/15 border border-amber-400/40 p-6 text-sm text-amber-100">
            {error}
          </div>
        ) : resources.length === 0 ? (
          <div className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-12 text-center space-y-2">
            <BookOpen className="h-10 w-10 text-[#3B82F6] mx-auto" />
            <h2 className="text-lg font-bold">No learning resources found</h2>
            <p className="text-sm text-[#C5D7FF]">
              Upload a PDF, DOCX, PPTX, TXT file, or add a YouTube / study link to get
              started.
            </p>
          </div>
        ) : (
          <div
            className={
              viewMode === 'GRID'
                ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5'
                : 'space-y-3'
            }
          >
            {resources.map((r) => (
              <article
                key={r.id}
                className="rounded-2xl bg-[#102C5C] border border-[#C5D7FF]/20 p-5 flex flex-col justify-between gap-4 hover:border-[#3B82F6] transition"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#071B45] px-2.5 py-0.5 text-[11px] font-bold text-[#C5D7FF]">
                      {r.resourceType === 'YOUTUBE_LINK' ? (
                        <Youtube className="h-3.5 w-3.5 text-red-400" />
                      ) : (
                        <FileText className="h-3.5 w-3.5 text-[#3B82F6]" />
                      )}
                      {r.resourceType}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        r.processingStatus === 'INDEXED'
                          ? 'bg-emerald-500/20 text-emerald-200'
                          : r.processingStatus === 'FAILED'
                            ? 'bg-red-500/20 text-red-200'
                            : 'bg-blue-500/20 text-blue-200'
                      }`}
                    >
                      {r.processingStatus}
                    </span>
                  </div>

                  <Link
                    to={`/resources/${r.id}`}
                    className="mt-3 block text-base font-bold text-white hover:text-[#3B82F6]"
                  >
                    {r.title}
                  </Link>

                  {r.description && (
                    <p className="mt-1 text-xs text-[#C5D7FF]/85 line-clamp-2">
                      {r.description}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-[#C5D7FF]">
                    {r.sourcePlatform && (
                      <span className="rounded bg-[#3B82F6]/25 px-2 py-0.5 font-semibold text-white">
                        {r.sourcePlatform}
                        {r.source?.lectureType ? ` • ${r.source.lectureType}` : ''}
                      </span>
                    )}
                    {r.transcript && (
                      <span
                        className={`rounded px-2 py-0.5 font-semibold ${
                          r.transcript.availabilityStatus === 'AVAILABLE'
                            ? 'bg-emerald-500/20 text-emerald-200'
                            : 'bg-amber-500/20 text-amber-200'
                        }`}
                      >
                        Transcript: {r.transcript.availabilityStatus}
                      </span>
                    )}
                    {r.folderName && (
                      <span className="rounded bg-[#071B45] px-2 py-0.5">
                        Folder: {r.folderName}
                      </span>
                    )}
                    {r.fileSizeBytes && (
                      <span className="rounded bg-[#071B45] px-2 py-0.5">
                        {(r.fileSizeBytes / 1024).toFixed(1)} KB
                      </span>
                    )}
                    {r.tags.map((t) => (
                      <span
                        key={t}
                        className="rounded bg-[#3B82F6]/20 px-2 py-0.5 text-[#C5D7FF]"
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-[#C5D7FF]/15 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/resources/${r.id}`}
                      className="text-xs font-semibold text-[#3B82F6] hover:underline"
                    >
                      Open Notes &amp; Content →
                    </Link>
                    <Link
                      to={`/ai/tutor?resourceId=${r.id}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#071B45] px-2 py-1 text-[11px] font-semibold text-[#C5D7FF] hover:text-white"
                    >
                      <MessageSquare className="h-3 w-3 text-[#3B82F6]" />
                      Ask AI Doubts
                    </Link>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(r.processingStatus === 'FAILED' || r.externalUrl) && (
                      <button
                        type="button"
                        onClick={() => void handleRetryResource(r.id)}
                        aria-label={`Reprocess ${r.title}`}
                        className="p-1.5 rounded-lg hover:bg-white/10 text-[#C5D7FF] cursor-pointer"
                      >
                        <RefreshCw className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleToggleBookmark(r)}
                      aria-label="Bookmark resource"
                      className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                    >
                      <Bookmark
                        className={`h-4 w-4 ${
                          r.isBookmarked
                            ? 'fill-[#3B82F6] text-[#3B82F6]'
                            : 'text-[#C5D7FF]'
                        }`}
                      />
                    </button>
                    {r.file && (
                      <button
                        type="button"
                        onClick={() => void handleDownload(r)}
                        aria-label="Download resource"
                        className="p-1.5 rounded-lg hover:bg-white/10 text-[#C5D7FF] cursor-pointer"
                      >
                        <Download className="h-4 w-4" />
                      </button>
                    )}
                    {r.externalUrl && (
                      <a
                        href={r.externalUrl}
                        target="_blank"
                        rel="noreferrer"
                        aria-label="Open external link"
                        className="p-1.5 rounded-lg hover:bg-white/10 text-[#C5D7FF]"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDeleteResource(r.id)}
                      aria-label="Delete resource"
                      className="p-1.5 rounded-lg hover:bg-red-500/20 text-red-300 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
