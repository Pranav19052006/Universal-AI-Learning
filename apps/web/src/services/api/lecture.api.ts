import type {
  BatchLinkItemType,
  ConnectedBatchDTO,
  ImportedMaterialCategory,
  LearningIntegrationCardDTO,
  LearningResourceDTO,
  LectureStudyTimerStateDTO,
  PlatformDetectionResultDTO,
  PWConnectorStatusDTO,
  PWUrlValidationResultDTO,
  ResourceFolderDTO,
  ResourceProcessingJobDTO,
  ResourceTaxonomyOptions,
} from '@universal-ai-learning/shared';
import { apiRequest, fetchAuthorizedBlob, uploadWithProgress } from './client';

export const lectureApi = {
  getTaxonomy: () => apiRequest<ResourceTaxonomyOptions>('/resources/taxonomy'),

  listResources: (params?: {
    q?: string;
    type?: string;
    folderId?: string;
    subjectId?: string;
    examId?: string;
    page?: number;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.type) qs.set('type', params.type);
    if (params?.folderId) qs.set('folderId', params.folderId);
    if (params?.subjectId) qs.set('subjectId', params.subjectId);
    if (params?.examId) qs.set('examId', params.examId);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<LearningResourceDTO[]>(`/resources${suffix}`);
  },

  getResource: (id: string) =>
    apiRequest<LearningResourceDTO>(`/resources/${encodeURIComponent(id)}`),

  updateResource: (id: string, payload: Record<string, unknown>) =>
    apiRequest<LearningResourceDTO>(`/resources/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteResource: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/resources/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  uploadFile: (formData: FormData, onProgress: (pct: number) => void = () => {}) =>
    uploadWithProgress<LearningResourceDTO>('/resources/upload', formData, onProgress),

  createNoteOrBook: (payload: Record<string, unknown>) =>
    apiRequest<LearningResourceDTO>('/resources/note', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  detectPlatform: (url: string) =>
    apiRequest<PlatformDetectionResultDTO>('/resources/detect-platform', {
      method: 'POST',
      body: JSON.stringify({ url }),
    }),

  importLectureUrl: (payload: {
    url: string;
    title?: string;
    description?: string;
    subjectId?: string;
    examId?: string;
    folderId?: string;
    tags?: string[];
  }) =>
    apiRequest<LearningResourceDTO>('/resources/import-url', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getProcessingStatus: (id: string) =>
    apiRequest<ResourceProcessingJobDTO>(`/resources/${encodeURIComponent(id)}/status`),

  retryProcessing: (id: string) =>
    apiRequest<ResourceProcessingJobDTO>(`/resources/${encodeURIComponent(id)}/retry`, {
      method: 'POST',
    }),

  downloadResourceBlob: (id: string, inline = false) =>
    fetchAuthorizedBlob(`/resources/${encodeURIComponent(id)}/download${inline ? '?inline=true' : ''}`),

  listFolders: () => apiRequest<ResourceFolderDTO[]>('/folders'),

  // Smart Lecture-Linked Study Timer
  getTimerState: (resourceId: string) =>
    apiRequest<LectureStudyTimerStateDTO>(
      `/resources/${encodeURIComponent(resourceId)}/timer/state`,
    ),

  startTimerSession: (
    resourceId: string,
    payload: { totalDurationSeconds?: number; currentPositionSeconds?: number; targetMode?: string },
  ) =>
    apiRequest<LectureStudyTimerStateDTO>(
      `/resources/${encodeURIComponent(resourceId)}/timer/start`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  updateTimerSession: (
    resourceId: string,
    sessionId: string,
    payload: Record<string, unknown>,
  ) =>
    apiRequest<LectureStudyTimerStateDTO>(
      `/resources/${encodeURIComponent(resourceId)}/timer/${encodeURIComponent(sessionId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    ),

  // Physics Wallah (PW) Authorised Batches & Workspace Integration
  listIntegrations: () => apiRequest<LearningIntegrationCardDTO[]>('/integrations'),
  getPwConnectorStatus: () =>
    apiRequest<PWConnectorStatusDTO>('/integrations/pw/connector-status'),
  validatePwUrl: (url: string) =>
    apiRequest<PWUrlValidationResultDTO>('/integrations/pw/validate-url', {
      method: 'POST',
      body: JSON.stringify({ url }),
    }),
  listPwBatches: () => apiRequest<ConnectedBatchDTO[]>('/integrations/pw/batches'),
  getPwBatch: (batchId: string) =>
    apiRequest<ConnectedBatchDTO>(`/integrations/pw/batches/${encodeURIComponent(batchId)}`),
  createPwBatch: (payload: Record<string, unknown>) =>
    apiRequest<ConnectedBatchDTO>('/integrations/pw/batches', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  addPwLectureLink: (
    batchId: string,
    payload: {
      linkType: BatchLinkItemType;
      title: string;
      url: string;
      subjectId?: string;
      chapterId?: string;
      teacherName?: string;
      durationMinutes?: number;
    },
  ) =>
    apiRequest(`/integrations/pw/batches/${encodeURIComponent(batchId)}/links`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  openPwLectureWorkspace: (linkId: string) =>
    apiRequest(`/integrations/pw/links/${encodeURIComponent(linkId)}/open-workspace`, {
      method: 'POST',
    }),
  importPwBatchMaterial: (
    batchId: string,
    formData: FormData,
    _category?: ImportedMaterialCategory,
    onProgress: (pct: number) => void = () => {},
  ) =>
    uploadWithProgress(
      `/integrations/pw/batches/${encodeURIComponent(batchId)}/materials`,
      formData,
      onProgress,
    ),
};
