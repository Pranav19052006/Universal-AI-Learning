import type {
  LectureStudyPackOutputKey,
  LectureStudyPackResponseDTO,
  LearningResourceDTO,
  SpeechLanguageHint,
  SttProviderAvailabilityDTO,
  SttProviderId,
} from '@universal-ai-learning/shared';
import {
  mobileApiRequest,
  uploadMobileResourceWithProgress,
} from './apiClient';
import { mobileAiApi } from './aiApi';

export function hasAccessibleMobileTranscript(
  item: LearningResourceDTO | null | undefined,
): boolean {
  if (!item?.transcript) return false;
  const status = item.transcript.availabilityStatus;
  return (
    (status === 'RETRIEVED' || status === 'UPLOADED' || status === 'AVAILABLE') &&
    Boolean(item.transcript.transcriptText && item.transcript.transcriptText.trim())
  );
}

export const mobileLectureNotesApi = {
  getSttConfig: () =>
    mobileApiRequest<SttProviderAvailabilityDTO>('/resources/stt-config', {
      method: 'GET',
    }),

  transcribeMediaForResource: (params: {
    resourceId?: string | null;
    file: { uri: string; name: string; mimeType: string };
    title?: string;
    subjectId?: string | null;
    examId?: string | null;
    folderId?: string | null;
    languageHint: SpeechLanguageHint;
    sttProvider: SttProviderId;
    onProgress: (pct: number) => void;
  }) => {
    const fd = new FormData();
    fd.append('file', {
      uri: params.file.uri,
      name: params.file.name,
      type: params.file.mimeType,
    } as unknown as Blob);
    fd.append('languageHint', params.languageHint);
    fd.append('sttProvider', params.sttProvider);

    if (params.resourceId) {
      return uploadMobileResourceWithProgress<LearningResourceDTO>(
        `/resources/${params.resourceId}/media-transcribe`,
        fd,
        params.onProgress,
      );
    }

    if (params.title?.trim()) fd.append('title', params.title.trim());
    if (params.subjectId) fd.append('subjectId', params.subjectId);
    if (params.examId) fd.append('examId', params.examId);
    if (params.folderId) fd.append('folderId', params.folderId);

    return uploadMobileResourceWithProgress<LearningResourceDTO>(
      '/resources/lecture-media',
      fd,
      params.onProgress,
    );
  },

  generateStudyPack: (payload: {
    resourceId: string;
    outputs?: LectureStudyPackOutputKey[];
    preferredLanguage?: string;
    forceRegenerate?: boolean;
  }): Promise<LectureStudyPackResponseDTO> =>
    mobileAiApi.generateLectureStudyPack(payload),
};
