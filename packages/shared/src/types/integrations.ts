import type { ResourceTypeValue } from './resource';

export type ExternalPlatformCode = 'PHYSICS_WALLAH' | 'YOUTUBE' | 'OTHER_COACHING';

export type PWBatchStatus = 'CONNECTED' | 'ARCHIVED' | 'DISCONNECTED';

export type BatchLinkItemType = 'LECTURE' | 'DPP' | 'TEST' | 'NOTE';

export type PWProgressMode = 'VERIFIED' | 'ESTIMATED';

export type ImportedMaterialCategory =
  | 'PW_PDF_NOTES'
  | 'DPP_PDF'
  | 'STUDY_MATERIAL'
  | 'TRANSCRIPT'
  | 'PERSONAL_NOTE';

export interface ExternalLearningPlatformDTO {
  id: string;
  code: string;
  name: string;
  officialDomains: string[];
  apiIntegrationStatus: 'DISABLED_UNOFFICIAL' | 'PARTNER_CONFIGURED';
  officialApiAvailable: boolean;
  directSyncEnabled: boolean;
  statusNote: string;
}

export interface PWConnectorStatusDTO {
  platformCode: 'PHYSICS_WALLAH';
  platformName: string;
  officialApiAvailable: boolean;
  directSyncEnabled: boolean;
  allowedDomains: string[];
  compliancePolicy: string[];
  requirementsForOfficialAccess: string[];
  supportedFallbackModes: string[];
}

export interface PWUrlValidationResultDTO {
  valid: boolean;
  isPwDomain: boolean;
  normalizedUrl: string;
  domain: string;
  suggestedResourceKind: BatchLinkItemType | 'BATCH_HOME';
  suggestedBatchName: string | null;
  requiresStudentAuthOnExternalSite: boolean;
  officialApiAvailable: boolean;
  message: string;
}

export interface BatchStudyProgressDTO {
  id: string;
  batchId: string;
  subjectId: string | null;
  chapterId: string | null;
  completedLectures: number;
  totalLectures: number;
  completedDpps: number;
  totalDpps: number;
  completedTests: number;
  totalTests: number;
  studyMinutes: number;
  personalNotesCount: number;
  completionPercent: number;
  lastStudiedAt: string | null;
}

export interface BatchLectureLinkDTO {
  id: string;
  batchId: string;
  subjectId: string | null;
  subjectName?: string | null;
  chapterId: string | null;
  chapterTitle?: string | null;
  resourceId?: string | null;
  teacherName?: string | null;
  itemType: BatchLinkItemType;
  title: string;
  externalUrl: string;
  notes: string | null;
  isCompleted: boolean;
  durationMinutes: number | null;
  lastPositionSeconds: number;
  watchedSeconds: number;
  questionsAttempted: number;
  progressMode: PWProgressMode;
  hasAccessibleTranscript: boolean;
  timerSessionsCount?: number;
  generatedMaterialsCount?: number;
  orderIndex: number;
  createdAt: string;
}

export interface BatchChapterDTO {
  id: string;
  batchId: string;
  subjectId: string;
  title: string;
  orderIndex: number;
  notes: string | null;
  isCompleted: boolean;
  links: BatchLectureLinkDTO[];
  createdAt: string;
}

export interface BatchSubjectDTO {
  id: string;
  batchId: string;
  name: string;
  teacherName: string | null;
  colorHex: string | null;
  orderIndex: number;
  chapters: BatchChapterDTO[];
  createdAt: string;
}

export interface ImportedLearningMaterialDTO {
  id: string;
  batchId: string;
  subjectId: string | null;
  subjectName: string | null;
  chapterId: string | null;
  chapterTitle: string | null;
  resourceId: string;
  title: string;
  materialCategory: ImportedMaterialCategory;
  resourceType: ResourceTypeValue;
  processingStatus: 'QUEUED' | 'PROCESSING' | 'INDEXED' | 'FAILED';
  fileSizeBytes: number | null;
  aiReady: boolean;
  createdAt: string;
}

export interface BatchRevisionHistoryItemDTO {
  id: string;
  kind: 'GENERATED_NOTE' | 'GENERATED_QUIZ' | 'FLASHCARD_DECK' | 'REVISION_ITEM';
  title: string;
  subtitle: string;
  resourceId: string | null;
  createdAt: string;
}

export interface ConnectedBatchDTO {
  id: string;
  userId: string;
  platformId: string;
  courseId: string | null;
  batchName: string;
  batchUrl: string;
  examCategory: string;
  startDate: string | null;
  endDate: string | null;
  status: PWBatchStatus;
  notes: string | null;
  subjects: BatchSubjectDTO[];
  links: BatchLectureLinkDTO[];
  importedMaterials: ImportedLearningMaterialDTO[];
  progress: BatchStudyProgressDTO | null;
  revisionHistory: BatchRevisionHistoryItemDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface LearningIntegrationCardDTO {
  code: string;
  name: string;
  description: string;
  routePath: string;
  mobileRoute: string;
  accentTheme: 'ORANGE_BLUE' | 'NAVY_BLUE';
  officialApiAvailable: boolean;
  directSyncEnabled: boolean;
  connectedBatchesCount: number;
  statusLabel: string;
  fallbackModes: string[];
}
