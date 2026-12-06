import type { LearnerCategory } from './user';

export type ExamDomainGroup =
  | 'MEDICAL'
  | 'ENGINEERING'
  | 'GOVERNMENT'
  | 'DEFENCE'
  | 'MANAGEMENT'
  | 'LAW'
  | 'UNIVERSITY'
  | 'SCHOOL'
  | 'PROFESSIONAL';

export interface PublicExamCatalogItem {
  id: string;
  code: string;
  name: string;
  category: LearnerCategory;
  domainGroup: ExamDomainGroup;
  conductingBody: string | null;
  durationMinutes: number;
  totalMarks: number;
  positiveMarks: number;
  negativeMarks: number;
}
