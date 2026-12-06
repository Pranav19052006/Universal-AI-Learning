# Database Design & Entity Relationship Architecture — UNIVERSAL AI LEARNING

**Engine:** MySQL 8.0+  
**ORM:** Prisma ORM (`apps/server/prisma/schema.prisma`)  
**Naming Convention:** PascalCase Prisma models mapped to `snake_case` MySQL tables (`@@map`), `VARCHAR(36)` CUID primary keys, UTC `DATETIME(3)` timestamps.

> **Part 2 Implementation Status:** The initial Prisma schema (`apps/server/prisma/schema.prisma`) and idempotent seed script (`apps/server/prisma/seed.ts`) are implemented covering the 16 foundational tables (`roles`, `users`, `user_profiles`, `user_sessions`, `user_settings`, `exams`, `subjects`, `syllabuses`, `chapters`, `topics`, `learning_resources`, `study_plans`, `questions`, `practice_sessions`, `test_attempts`, `notifications`). Additional Phase 4+ tables (`document_chunks`, `ai_tutor_sessions`, `mind_maps`, `flashcards`, `oauth_connections`, `audit_logs`, etc.) documented below will be added incrementally via Prisma migrations in their respective phases.

---

## 1. Core Database Principles

1. **User-Level Data Isolation:** Every user-created resource (`LearningResource`, `StudyNote`, `MindMap`, `FlashcardDeck`, `AiTutorSession`, `ExamAttempt`, `StudyPlan`, `Notification`, `OAuthConnection`) carries a non-null `userId` foreign key indexed for fast ownership checks (`WHERE id = ? AND user_id = ?`).
2. **Configurable Academic Taxonomy:** Exams, syllabuses, and marking schemes are fully relational and admin-configurable—supporting School (CBSE/ICSE/State/IB), College, Competitive Exams (JEE/NEET/UPSC/GATE/CAT/etc.), and Professional certifications.
3. **Immutable Snapshots for Attempts:** When a learner starts a `TimedExamAttempt`, question snapshots and active marking rules are bound to the attempt so later admin edits to question wording or marking schemes never retroactively corrupt historical scores.
4. **Soft Deletion & Auditability:** Critical user assets and accounts support `deletedAt` for safe recovery/retention compliance, while security events write append-only records to `AuditLog`.

---

## 2. Entity Relationship Overview

```mermaid
erDiagram
    User ||--o| UserProfile : has
    User ||--o| LearnerOnboarding : completes
    User ||--o{ RefreshToken : holds
    User ||--o{ VerificationOtp : requests
    User ||--o{ OAuthConnection : connects
    User ||--o{ AuditLog : generates
    User ||--o{ FileAsset : uploads
    User ||--o{ LearningResource : owns
    User ||--o{ AiTutorSession : starts
    User ||--o{ StudyNote : creates
    User ||--o{ MindMap : creates
    User ||--o{ FlashcardDeck : owns
    User ||--o{ DppAssignment : receives
    User ||--o{ ExamAttempt : takes
    User ||--o{ StudyPlan : follows
    User ||--o{ ExamCountdown : tracks
    User ||--o{ Notification : receives
    User ||--o{ DevicePushToken : registers

    LearningTrack ||--o{ ExamBoardConfig : organizes
    ExamBoardConfig ||--o{ Subject : contains
    ExamBoardConfig ||--o{ MarkingScheme : defines
    Subject ||--o{ Topic : contains
    Topic ||--o{ QuestionBank : tags

    LearningResource ||--o{ DocumentChunk : splits_into
    FileAsset ||--o| LearningResource : backs

    AiTutorSession ||--o{ AiTutorMessage : contains
    FlashcardDeck ||--o{ Flashcard : contains
    Flashcard ||--o{ FlashcardReview : tracks

    QuestionBank ||--o{ QuestionOption : has
    QuestionBank ||--o| PyqMetadata : extends
    ExamTemplate ||--o{ ExamTemplateSection : defines
    ExamTemplate ||--o{ ExamAttempt : instantiates
    ExamAttempt ||--o{ ExamResponse : records
    DppAssignment ||--o{ DppItem : contains

    StudyPlan ||--o{ StudyTask : schedules
    Topic ||--o{ RevisionSchedule : schedules
```

---

## 3. Domain-by-Domain Table Specifications

### 3.1 Identity, Authentication & Audit
| Table (`@@map`) | Key Columns | Purpose & Constraints |
|---|---|---|
| `users` | `id`, `email` (unique nullable), `mobileNumber` (unique nullable), `passwordHash`, `role` (ENUM: `STUDENT`, `EDUCATOR`, `MODERATOR`, `ADMIN`, `SUPER_ADMIN`), `status` (`ACTIVE`, `SUSPENDED`, `PENDING`), `emailVerifiedAt`, `mobileVerifiedAt`, `lastLoginAt`, `createdAt`, `updatedAt`, `deletedAt` | Core identity. Check constraint / app invariant: at least one of `email` or `mobileNumber` must be present. |
| `user_profiles` | `id`, `userId` (unique FK), `fullName`, `avatarFileId` (FK nullable), `bio`, `timezone`, `preferredLocale`, `accessibilityReducedMotion`, `notificationPrefsJson` | Personal profile & accessibility/notification settings. |
| `learner_onboardings` | `id`, `userId` (unique FK), `learnerCategory` (`SCHOOL`, `COLLEGE`, `COMPETITIVE`, `PROFESSIONAL`), `primaryTrackId` (FK), `targetExamId` (FK nullable), `dailyStudyMinutes`, `currentLevel`, `completedAt` | Stores onboarding goals used by the adaptive planner & AI tutor. |
| `refresh_tokens` | `id`, `userId` (FK), `familyId`, `tokenHash` (unique), `deviceName`, `platform` (`WEB`, `ANDROID`), `ipAddress`, `expiresAt`, `revokedAt`, `replacedByTokenId` | Enables refresh-token rotation and automatic family revocation on token reuse detection. |
| `verification_otps` | `id`, `userId` (FK nullable), `target` (email or phone), `channel` (`EMAIL`, `SMS`), `purpose` (`EMAIL_VERIFY`, `MOBILE_VERIFY`, `PASSWORD_RESET`, `LOGIN_OTP`), `codeHash`, `attempts`, `expiresAt`, `consumedAt` | Stores hashed 6-digit OTPs/tokens with strict attempt limits & TTL. |
| `oauth_connections` | `id`, `userId` (FK), `provider` (`GOOGLE_DRIVE`, `GOOGLE_CALENDAR`, `NOTION`, `GITHUB`, etc.), `providerAccountId`, `encryptedAccessToken`, `encryptedRefreshToken`, `scopes`, `expiresAt`, `status` | AES-256-GCM encrypted OAuth credentials for external integrations. |
| `audit_logs` | `id`, `actorUserId` (FK nullable), `action`, `resourceType`, `resourceId`, `ipAddress`, `userAgent`, `metadataJson`, `createdAt` | Immutable security & admin audit trail (indexed by `actorUserId`, `action`, `createdAt`). |

### 3.2 Configurable Curriculum & Examination Taxonomy
| Table (`@@map`) | Key Columns | Purpose & Constraints |
|---|---|---|
| `learning_tracks` | `id`, `slug` (unique), `name`, `category` (`SCHOOL`, `COLLEGE`, `COMPETITIVE`, `PROFESSIONAL`), `description`, `isActive`, `sortOrder` | Top-level learner tracks (e.g., "Class 12 Science", "JEE Main & Advanced", "AWS Solutions Architect"). |
| `exam_board_configs` | `id`, `trackId` (FK), `code` (unique), `name`, `conductingBody`, `defaultDurationMinutes`, `totalMarks`, `isActive`, `configJson` | Configurable exam metadata. |
| `marking_schemes` | `id`, `examConfigId` (FK), `name`, `correctMarks` (Decimal), `incorrectPenalty` (Decimal), `unattemptedMarks` (Decimal), `partialMarkingRulesJson`, `isDefault` | Supports positive, negative (e.g., +4/-1), partial, and zero-penalty schemes. |
| `subjects` | `id`, `examConfigId` (FK nullable), `trackId` (FK), `name`, `code`, `sortOrder` | Subject grouping (Physics, Data Structures, Constitutional Law, etc.). |
| `topics` | `id`, `subjectId` (FK), `parentTopicId` (self-FK nullable), `name`, `slug`, `weightagePercent`, `estimatedHours`, `syllabusCode` | Hierarchical syllabus tree (Chapter → Subtopic). |

### 3.3 Files, Learning Resources & RAG Chunks
| Table (`@@map`) | Key Columns | Purpose & Constraints |
|---|---|---|
| `file_assets` | `id`, `userId` (FK), `storageProvider` (`S3`, `CLOUDINARY`), `objectKey` (unique), `originalFilename`, `mimeType`, `sizeBytes`, `checksumSha256`, `status` (`PENDING`, `READY`, `FAILED`, `DELETED`), `createdAt` | Tracks uploaded files without exposing storage credentials. |
| `learning_resources` | `id`, `userId` (FK), `fileAssetId` (FK nullable), `topicId` (FK nullable), `title`, `sourceType` (`PDF`, `IMAGE`, `TEXT_NOTE`, `URL_SUMMARY`, `CURATED`), `visibility` (`PRIVATE`, `PUBLIC_CURATED`), `processingStatus` (`QUEUED`, `PROCESSING`, `INDEXED`, `FAILED`), `pageCount`, `rightsAttested` (Boolean), `createdAt` | User or curated learning material metadata. `rightsAttested` records user confirmation of authorized material. |
| `document_chunks` | `id`, `resourceId` (FK), `userId` (FK), `chunkIndex`, `pageNumber`, `contentText` (`TEXT`), `tokenCount`, `embeddingJson` (`JSON` or external vector ID), `createdAt` | Indexed chunks for RAG retrieval. Always filtered by `userId` or `CURATED` visibility. |
| `bookmarks` | `id`, `userId` (FK), `targetType` (`RESOURCE`, `NOTE`, `QUESTION`, `PYQ`), `targetId`, `createdAt` | Unified bookmarking across modules. |

### 3.4 AI Tutor, Notes, Mind Maps & Flashcards
| Table (`@@map`) | Key Columns | Purpose & Constraints |
|---|---|---|
| `ai_tutor_sessions` | `id`, `userId` (FK), `topicId` (FK nullable), `resourceId` (FK nullable), `title`, `mode` (`CONCEPT`, `DOUBT`, `SOCRATIC`, `EXAM_COACH`), `createdAt`, `updatedAt` | Conversational tutoring session context. |
| `ai_tutor_messages` | `id`, `sessionId` (FK), `role` (`USER`, `ASSISTANT`, `SYSTEM`), `content` (`LONGTEXT`), `citationsJson`, `modelUsed`, `inputTokens`, `outputTokens`, `createdAt` | Persisted chat history + RAG citations + token accounting. |
| `study_notes` | `id`, `userId` (FK), `topicId` (FK nullable), `resourceId` (FK nullable), `title`, `markdownContent` (`LONGTEXT`), `summary`, `isAiGenerated`, `version`, `updatedAt` | Rich structured study notes (manual or AI-synthesized). |
| `mind_maps` | `id`, `userId` (FK), `topicId` (FK nullable), `resourceId` (FK nullable), `title`, `graphJson` (`JSON` nodes + edges), `isAiGenerated`, `updatedAt` | Interactive mind-map graph data rendered on Web & Android. |
| `flashcard_decks` | `id`, `userId` (FK), `topicId` (FK nullable), `title`, `description`, `cardCount`, `createdAt` | Deck container. |
| `flashcards` | `id`, `deckId` (FK), `userId` (FK), `frontText`, `backText`, `hintText`, `tagsJson`, `isAiGenerated` | Individual flashcard content. |
| `flashcard_reviews` | `id`, `flashcardId` (FK), `userId` (FK), `easeFactor` (Float), `intervalDays` (Int), `repetitions` (Int), `nextReviewAt`, `lastRating` (`AGAIN`, `HARD`, `GOOD`, `EASY`), `reviewedAt` | Spaced-repetition (SM-2) scheduling state per card. |

### 3.5 Question Bank, PYQ, DPP & Timed Examinations
| Table (`@@map`) | Key Columns | Purpose & Constraints |
|---|---|---|
| `question_bank` | `id`, `topicId` (FK), `createdByUserId` (FK nullable), `questionType` (`MCQ_SINGLE`, `MCQ_MULTI`, `NUMERICAL`, `SUBJECTIVE`), `difficulty` (`EASY`, `MEDIUM`, `HARD`), `stemMarkdown` (`TEXT`), `explanationMarkdown` (`TEXT`), `numericalAnswer`, `isPyq`, `isAiGenerated`, `reviewStatus` (`DRAFT`, `APPROVED`, `ARCHIVED`) | Unified question repository supporting curated, PYQ, and AI-generated items. |
| `question_options` | `id`, `questionId` (FK), `optionKey` (`A`, `B`, `C`, `D`...), `contentMarkdown`, `isCorrect` | Options for objective questions. Never sent with `isCorrect` during active timed attempts! |
| `pyq_metadata` | `id`, `questionId` (unique FK), `examConfigId` (FK), `examYear` (Int), `sessionShift`, `paperCode`, `officialQuestionNo` | Dedicated PYQ filtering attributes (exam, year, shift, paper). |
| `dpp_assignments` | `id`, `userId` (FK), `topicId` (FK nullable), `assignedDate` (`DATE`), `status` (`PENDING`, `IN_PROGRESS`, `COMPLETED`), `score`, `maxScore` | Daily Practice Problem sets tailored to learner's track/weak topics. |
| `dpp_items` | `id`, `dppId` (FK), `questionId` (FK), `selectedOptionKeysJson`, `numericalResponse`, `isCorrect`, `timeSpentSec`, `answeredAt` | Individual DPP answers & timing. |
| `exam_templates` | `id`, `examConfigId` (FK), `title`, `templateType` (`FULL_MOCK`, `SECTIONAL`, `CUSTOM_TOPIC`, `PYQ_PAPER`), `durationMinutes`, `markingSchemeId` (FK), `isPublished` | Blueprint for timed exams. |
| `exam_template_sections` | `id`, `templateId` (FK), `subjectId` (FK nullable), `title`, `sortOrder`, `questionIdsJson` or join table | Section structure & question ordering. |
| `exam_attempts` | `id`, `userId` (FK), `templateId` (FK), `status` (`IN_PROGRESS`, `SUBMITTED`, `AUTO_SUBMITTED`, `EVALUATED`), `startedAt`, `endsAt`, `submittedAt`, `totalScore`, `maxScore`, `accuracyPercent`, `snapshotConfigJson` | Server-enforced exam timer & scoring record. |
| `exam_responses` | `id`, `attemptId` (FK), `questionId` (FK), `selectedOptionKeysJson`, `numericalResponse`, `markedForReview`, `timeSpentSec`, `marksAwarded`, `isCorrect` | Granular per-question response & telemetry. |

### 3.6 Study Planner, Revision, Countdowns, Analytics & Motivation
| Table (`@@map`) | Key Columns | Purpose & Constraints |
|---|---|---|
| `study_plans` | `id`, `userId` (FK), `examConfigId` (FK nullable), `title`, `startDate`, `targetEndDate`, `status` (`ACTIVE`, `PAUSED`, `COMPLETED`), `adaptiveConfigJson` | Adaptive study plan master record. |
| `study_tasks` | `id`, `planId` (FK), `userId` (FK), `topicId` (FK nullable), `title`, `taskType` (`LEARN`, `PRACTICE`, `REVISION`, `MOCK_EXAM`), `scheduledDate`, `estimatedMinutes`, `status` (`TODO`, `DONE`, `RESCHEDULED`, `SKIPPED`), `completedAt` | Daily actionable tasks adapted based on completion & weak topics. |
| `revision_schedules` | `id`, `userId` (FK), `topicId` (FK), `cycleNumber`, `dueAt`, `completedAt`, `confidenceScore` (1–5), `status` (`DUE`, `COMPLETED`, `OVERDUE`) | Topic-level spaced revision scheduler (1d / 3d / 7d / 21d). |
| `exam_count_downs` | `id`, `userId` (FK), `examConfigId` (FK nullable), `title`, `examDateTime`, `targetScore`, `isPrimary` | Powers dashboard & mobile widget exam countdowns. |
| `performance_snapshots` | `id`, `userId` (FK), `snapshotDate` (`DATE`), `subjectId` (FK nullable), `topicId` (FK nullable), `questionsAttempted`, `questionsCorrect`, `avgTimePerQuestionSec`, `studyMinutes`, `masteryScore` | Pre-aggregated analytics for fast Recharts & mobile charts. |
| `streak_and_motivation` | `id`, `userId` (unique FK), `currentStreakDays`, `longestStreakDays`, `lastActiveDate`, `totalXp`, `weeklyGoalMinutes`, `milestonesJson` | Motivation centre progress & milestone badges. |

### 3.7 Notifications, Integrations & System Settings
| Table (`@@map`) | Key Columns | Purpose & Constraints |
|---|---|---|
| `notifications` | `id`, `userId` (FK), `category` (`REMINDER`, `EXAM`, `DPP`, `AI`, `SYSTEM`), `title`, `body`, `deepLink`, `readAt`, `createdAt` | In-app notification inbox. |
| `device_push_tokens` | `id`, `userId` (FK), `platform` (`ANDROID`, `WEB`), `fcmToken` (unique), `deviceInfo`, `isActive`, `lastSeenAt` | Stores FCM registration tokens per device. |
| `external_integrations` | `id`, `userId` (FK), `oauthConnectionId` (FK), `integrationType` (`CALENDAR_SYNC`, `DRIVE_IMPORT`, `NOTION_EXPORT`), `syncEnabled`, `lastSyncedAt`, `syncCursor` | Tracks sync state for connected external apps. |
| `system_settings` | `key` (PK), `valueJson`, `updatedByUserId`, `updatedAt` | Feature flags, AI daily quota caps, maintenance toggles. |

---

## 4. Indexing, Migrations & Seed Strategy

1. **Critical Composite Indexes:**
   - `refresh_tokens(user_id, revoked_at, expires_at)`
   - `document_chunks(user_id, resource_id)`
   - `question_bank(topic_id, difficulty, review_status)`
   - `pyq_metadata(exam_config_id, exam_year)`
   - `exam_attempts(user_id, status, started_at)`
   - `study_tasks(user_id, scheduled_date, status)`
   - `notifications(user_id, read_at, created_at)`
2. **Prisma Migrations:**
   - Local dev uses `prisma migrate dev` with descriptive migration names.
   - Staging/Prod uses `prisma migrate deploy` in a pre-deploy CI job before rolling backend containers.
3. **Idempotent Seed (`prisma/seed.ts`):**
   - Seeds the 4 `LearningTrack` categories (School, College, Competitive, Professional).
   - Seeds sample `ExamBoardConfig` + `MarkingScheme` templates (e.g., `+4/-1` objective competitive, `+1/0` school practice, professional certification pass-threshold).
   - Seeds sample `Subject` and `Topic` hierarchies.
   - **Never** seeds hardcoded production admin passwords in source code (admin bootstrap reads one-time env/CLI script during deployment).

### Part 7 — AI Learning Engine Tables (`apps/server/prisma/schema.prisma`)
- `document_chunks` (`DocumentChunk`): Chunked page text + normalized keywords for RAG top-K retrieval, cascade-deleted with `LearningResource`.
- `ai_conversations` (`AIConversation`) & `ai_messages` (`AIMessage`): Multi-turn Tutor and Document Q&A conversations with explanation preferences, save/bookmark flags, citations JSON, and token tracking.
- `generated_notes` (`GeneratedNote`): Structured section JSON + Markdown across 10 formats.
- `mind_maps` (`MindMap`): Hierarchical `rootNodeJson` trees supporting branch regeneration.
- `flashcard_decks` (`FlashcardDeck`) & `flashcards` (`Flashcard`): Decks and cards tracking SM-2 `easeFactor`, `intervalDays`, `repetitions`, `nextReviewAt`, and `masteryStatus`.
- `generated_quizzes` (`GeneratedQuiz`) & `generated_questions` (`GeneratedQuestion`): AI practice quizzes explicitly flagged `isAiGenerated: true`, distinct from Part 8 curated PYQs.
- `ai_usage_logs` (`AIUsageLog`): Audit and per-user daily quota enforcement telemetry.
- `revision_items` (`RevisionItem`): Prioritized revision queue fed by quiz mistakes, flagged flashcards, and AI revision planning.

### Part 8 — Examination Preparation Engine Tables (`apps/server/prisma/schema.prisma`)
- `exam_subjects` (`ExamSubject`) & `exam_sections` (`ExamSection`): Configurable exam subjects and per-section marking rules (+marks / -negative marks / allowed question types).
- `questions` (`Question`), `question_options` (`QuestionOption`), `question_sources` (`QuestionSource`), `question_verifications` (`QuestionVerification`): Universal Question Bank & PYQs strictly separating `VERIFIED_PYQ`, `UNVERIFIED_IMPORTED`, and `AI_GENERATED`.
- `daily_practice_sets` (`DailyPracticeSet`) & `daily_practice_questions` (`DailyPracticeQuestion`): DPP configurations, daily targets, and per-item scoring.
- `mock_tests` (`MockTest`) & `mock_test_sections` (`MockTestSection`): Curated, PYQ, custom, and AI mock tests.
- `test_attempts` (`TestAttempt`), `test_responses` (`TestResponse`), `test_results` (`TestResult`): Frozen marking config snapshots (`config_snapshot_json`), timing/review state, objective/subjective evaluations (`is_ai_estimated`), and topic/subject accuracy breakdowns.
- `question_collections` (`QuestionCollection`), `question_bookmarks` (`QuestionBookmark`), `incorrect_questions` (`IncorrectQuestion`): Student-isolated bookmark folders and mistake bank feeding Part 9 analytics & revision.

### Part 9 — Smart Study Planner, Revision Engine & Analytics Tables (`apps/server/prisma/schema.prisma`)
- `learning_goals` (`LearningGoal`) & `study_availabilities` (`StudyAvailability`): Student goals, completed/pending chapters, `skillTags` (for Part 10), daily study hours, preferred slots, and holiday exclusions.
- `study_plans` (`StudyPlan`) & `study_plan_tasks` (`StudyPlanTask`): Capacity-capped scheduled learning tasks with adaptation reason tracking.
- `study_sessions` (`StudySession`), `syllabus_progress` (`SyllabusProgress`), `topic_masteries` (`TopicMastery`), and `exam_milestones` (`ExamMilestone`): Verified session durations, syllabus statuses, weak-topic confidence telemetry, and milestones.
- `revision_schedules` (`RevisionSchedule`) & `revision_attempts` (`RevisionAttempt`): Deduplicated (`userId + sourceKind + sourceRefId`) SM-2 revision engine across flashcards, wrong questions, and bookmarks.
- `student_analytics_snapshots` (`StudentAnalytics`) & `study_reminders` (`StudyReminder`): Analytics snapshots and Part 11 reminder event triggers synced to `notifications`.

### Part 11 — Notifications, Motivation, Support & Administration Tables

- `notifications` (`Notification`), `notification_preferences` (`NotificationPreference`), `notification_devices` (`NotificationDevice`), `notification_deliveries` (`NotificationDelivery`): Multi-channel inbox, quiet-hour/timezone preferences, registered Android/Web FCM tokens, and idempotent (`dedupe_key`) delivery/retry tracking.
- `reminders` (`Reminder`): Configurable recurring/one-off smart reminders integrated with `study_reminders` and quiet-hour deferral.
- `achievements` (`Achievement`), `user_achievements` (`UserAchievement`), `student_streaks` (`StudentStreak`), `student_points` (`StudentPoints`): Evidence-verified badge catalog, unique user award history (`[user_id, achievement_id]`), IANA-timezone calendar streaks, and non-duplicated point totals.
- `announcements` (`Announcement`), `support_tickets` (`SupportTicket`), `support_responses` (`SupportResponse`), `admin_activity_logs` (`AdminActivityLog`): Official announcements, student support ticket conversations (with `is_internal_note` flag), and immutable administrative audit trails.
