export type ResourceTypeValue =
  | 'PDF'
  | 'DOCX'
  | 'PPTX'
  | 'TXT'
  | 'IMAGE'
  | 'AUDIO'
  | 'VIDEO'
  | 'PERSONAL_NOTE'
  | 'YOUTUBE_LINK'
  | 'WEBSITE_LINK'
  | 'BOOK_REFERENCE'
  | 'NOTES'
  | 'MINDMAP'
  | 'FLASHCARD_DECK'
  | 'CURATED';

export type ProcessingStatusValue = 'QUEUED' | 'PROCESSING' | 'INDEXED' | 'FAILED';

export type ProcessingJobStatusValue =
  | 'QUEUED'
  | 'VALIDATING'
  | 'EXTRACTING'
  | 'OCR_REQUIRED'
  | 'COMPLETED'
  | 'FAILED';

export type ContentSourceMethodValue =
  | 'PDF_TEXT'
  | 'DOCX_TEXT'
  | 'PPTX_SLIDE'
  | 'TXT'
  | 'OCR'
  | 'PERSONAL_NOTE'
  | 'TRANSCRIPT'
  | 'METADATA';

export interface ResourceFolderDTO {
  id: string;
  name: string;
  color: string | null;
  parentFolderId: string | null;
  resourceCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ResourceFileDTO {
  id: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  checksumSha256: string;
}

export interface ResourceProcessingJobDTO {
  id: string;
  status: ProcessingJobStatusValue;
  stage: string;
  attemptCount: number;
  ocrUsed: boolean;
  errorMessage: string | null;
  startedAt: string | null;
  completedAt: string | null;
  updatedAt: string;
}

export interface ExtractedPageContentDTO {
  id: string;
  pageNumber: number;
  chunkIndex: number;
  sourceMethod: ContentSourceMethodValue;
  contentText: string;
  wordCount: number;
  charCount: number;
}

export type SttProviderId = 'auto' | 'groq_whisper' | 'gemini';
export type SpeechLanguageHint = 'auto' | 'en' | 'hi' | 'hinglish';

export interface UncertainScientificTermDTO {
  term: string;
  timestampLabel: string | null;
  reason: string;
  suggestedCheck: string;
  confidence: 'LOW' | 'MEDIUM';
}

export interface TranscriptionWarningDTO {
  timestampLabel: string | null;
  category:
    | 'AUDIO_NOISE'
    | 'CODE_SWITCHING'
    | 'TRUNCATED_OR_MISSING'
    | 'PROVIDER_LIMIT';
  message: string;
}

export interface SttProviderAvailabilityDTO {
  configuredProvider: SttProviderId;
  ffmpegAvailable: boolean;
  providers: Array<{
    id: Exclude<SttProviderId, 'auto'>;
    label: string;
    configured: boolean;
    supportsVideoDirectly: boolean;
    supportsMixedHindiEnglish: boolean;
    quotaNote: string;
  }>;
}

export interface TranscriptSegmentDTO {
  startSeconds: number;
  endSeconds?: number;
  label: string;
  text: string;
  uncertain?: boolean;
}

export type LectureImportMode = 'YOUTUBE_LECTURE' | 'COACHING_BATCH';
export type PlatformCode = 'YOUTUBE' | 'COACHING_BATCH' | 'EDUCATIONAL_WEB';
export type LectureAccessState = 'PUBLIC' | 'RESTRICTED' | 'REQUIRES_AUTH' | 'UNSUPPORTED';
export type TranscriptAvailabilityStatus =
  | 'RETRIEVED'
  | 'UNAVAILABLE'
  | 'RESTRICTED'
  | 'UPLOADED'
  | 'NOT_APPLICABLE';

export interface PlatformDetectionResultDTO {
  normalizedUrl: string;
  domain: string;
  platformCode: PlatformCode;
  platformName: string;
  lectureType: 'VIDEO' | 'SHORTS' | 'PLAYLIST' | 'BATCH_LECTURE' | 'WEB_RESOURCE';
  integrationMode:
    | 'YOUTUBE_PUBLIC'
    | 'OFFICIAL_API'
    | 'PUBLIC_HTML'
    | 'MANUAL_FALLBACK'
    | 'RESTRICTED';
  officialApiAvailable: boolean;
  requiresAuth: boolean;
  accessState: LectureAccessState;
  suggestedTitle: string;
  channelName: string | null;
  videoId: string | null;
  playlistId: string | null;
  thumbnailUrl: string | null;
  statusNote: string;
  supportedFallbackActions: Array<
    | 'UPLOAD_TRANSCRIPT'
    | 'UPLOAD_AUDIO'
    | 'UPLOAD_VIDEO'
    | 'RECORD_AUDIO'
    | 'UPLOAD_PDF'
    | 'UPLOAD_NOTES'
  >;
}

export interface ResourceSourceDTO {
  id: string;
  sourceUrl: string;
  normalizedUrl: string;
  platformCode: string;
  platformName: string;
  domain: string;
  lectureType: string;
  integrationMode: string;
  videoId: string | null;
  playlistId: string | null;
  channelName: string | null;
  thumbnailUrl: string | null;
  accessState: string;
  officialApiAvailable: boolean;
  requiresAuth: boolean;
  statusNote: string | null;
}

export interface ResourceTranscriptDTO {
  id: string;
  sourceMethod: string;
  language: string;
  availabilityStatus: string;
  availabilityMessage: string;
  transcriptText: string | null;
  segments: TranscriptSegmentDTO[];
  wordCount: number;
  sttProvider?: string | null;
  durationSeconds?: number | null;
  uncertainTerms?: UncertainScientificTermDTO[];
  transcriptionWarnings?: TranscriptionWarningDTO[];
  fromCache?: boolean;
  updatedAt: string;
}

export interface LearningResourceDTO {
  id: string;
  title: string;
  description: string | null;
  resourceType: ResourceTypeValue;
  sourcePlatform?: string | null;
  sourceKind?: string | null;
  folderId: string | null;
  folderName: string | null;
  subjectId: string | null;
  subjectName: string | null;
  examId: string | null;
  examName: string | null;
  chapterId: string | null;
  chapterTitle: string | null;
  topicId: string | null;
  topicTitle: string | null;
  externalUrl: string | null;
  fileSizeBytes: number | null;
  mimeType: string | null;
  isBookmarked: boolean;
  processingStatus: ProcessingStatusValue;
  tags: string[];
  metadata: Record<string, unknown> | null;
  file: ResourceFileDTO | null;
  source?: ResourceSourceDTO | null;
  transcript?: ResourceTranscriptDTO | null;
  latestJob: ResourceProcessingJobDTO | null;
  createdAt: string;
  updatedAt: string;
}

export interface ResourceTaxonomyOptions {
  subjects: Array<{ id: string; name: string; examId: string | null }>;
  exams: Array<{ id: string; name: string; code: string }>;
  chapters: Array<{ id: string; title: string; syllabusId: string }>;
  topics: Array<{ id: string; title: string; chapterId: string }>;
}

export type LectureTimerStatus =
  | 'IDLE'
  | 'RUNNING'
  | 'PAUSED'
  | 'COMPLETED'
  | 'STOPPED'
  | 'EXPIRED';

export interface LectureStudySessionDTO {
  id: string;
  resourceId: string;
  lectureTitle: string;
  totalDurationSeconds: number;
  startPositionSeconds: number;
  lastPositionSeconds: number;
  selectedTimerSeconds: number;
  remainingTimerSeconds: number;
  actualStudySeconds: number;
  status: LectureTimerStatus;
  lectureCompleted: boolean;
  startedAt: string;
  endedAt: string | null;
  updatedAt: string;
}

export interface LectureStudyTimerStateDTO {
  resourceId: string;
  lastPositionSeconds: number;
  totalDurationSeconds: number;
  lectureCompleted: boolean;
  activeSession: LectureStudySessionDTO | null;
  history: LectureStudySessionDTO[];
}
