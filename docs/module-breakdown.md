# Product Module Breakdown (25 Modules) — UNIVERSAL AI LEARNING

This document maps all **25 required platform modules** across the backend (`apps/server`), shared package (`packages/shared`), web platform (`apps/web`), and Android application (`apps/mobile`).

---

## Module Matrix

| # | Module | Backend Services / Routes | Primary DB Entities | Web & Android Surfaces | Phase |
|---|---|---|---|---|---|
| **1** | **Brand Identity & UI/UX** | N/A (`packages/shared` tokens) | `UserProfile` (theme/motion prefs) | Web & Android Animated Splash, `<BrandLogoPlaceholder />`, shared palette (`#071B45`) | Phase 2 |
| **2** | **Public Website** | `/api/v1/catalog/*` (public read-only tracks & exams) | `LearningTrack`, `ExamBoardConfig` | Public Web routes (`/home`, `/features`, `/about`, `/categories`, `/exams-catalog`) + Android Welcome flow | Phase 2 / 4 |
| **3** | **Web Application Shell** | `/api/v1/auth/me`, `/api/v1/health` | `User`, `UserProfile` | Responsive desktop/tablet/mobile React + Vite shell, sidebar, topbar, route guards | Phase 2 / 3 |
| **4** | **Android Application Shell** | `/api/v1/auth/me`, `/api/v1/notifications/devices` | `User`, `DevicePushToken` | Expo Router tabs (`Home`, `Learn`, `Practice`, `Planner`, `Profile`), offline cache, SecureStore | Phase 2 / 3 |
| **5** | **Authentication & Profiles** | `/api/v1/auth/*`, `/api/v1/users/*` | `User`, `UserProfile`, `RefreshToken`, `VerificationOtp`, `AuditLog` | Email & mobile registration, login, OTP verify, forgot/reset password, profile settings | Phase 3 |
| **6** | **Student Onboarding** | `/api/v1/onboarding`, `/api/v1/catalog/*` | `LearnerOnboarding`, `LearningTrack`, `ExamBoardConfig` | Guided multi-step onboarding wizard (School / College / Competitive / Professional + targets) | Phase 4 |
| **7** | **Learning Resources** | `services/learning/`, `/api/v1/resources/*` | `LearningResource`, `Subject`, `Topic`, `Bookmark` | Resource library, syllabus explorer, bookmark manager, rights-attested uploads | Phase 4 |
| **8** | **PDF & Document Processing** | `services/learning/`, `jobs/pdfIngestionJob`, `/api/v1/files/*` | `FileAsset`, `LearningResource`, `DocumentChunk` | Signed direct upload, processing progress badge, page/chunk viewer | Phase 4 |
| **9** | **AI Tutor** | `services/ai/`, `/api/v1/ai/tutor/*` | `AiTutorSession`, `AiTutorMessage`, `DocumentChunk` | Streaming RAG chat with citations, mode selector (Concept / Doubt / Socratic / Exam Coach) | Phase 5 |
| **10** | **AI Notes & Mind Maps** | `services/ai/`, `services/learning/`, `/api/v1/notes/*`, `/api/v1/mindmaps/*` | `StudyNote`, `MindMap` | Markdown note editor + AI synthesizer; interactive pan/zoom mind-map viewer | Phase 5 |
| **11** | **Flashcards** | `services/learning/`, `/api/v1/flashcards/*` | `FlashcardDeck`, `Flashcard`, `FlashcardReview` | AI deck generator, SM-2 spaced repetition review mode, swipe cards on Android | Phase 5 |
| **12** | **Question Generation** | `services/ai/`, `/api/v1/ai/generate/questions` | `QuestionBank`, `QuestionOption` | Topic/difficulty-targeted AI practice generator (MCQ, multi-select, numerical, subjective) | Phase 5 |
| **13** | **PYQ Database** | `services/pyq/`, `/api/v1/pyq/*` | `QuestionBank`, `PyqMetadata`, `ExamBoardConfig` | Filterable Past Year Questions by exam, year, shift, subject, topic & instant explanation | Phase 6 |
| **14** | **DPP System** | `services/pyq/`, `jobs/dppJob`, `/api/v1/dpp/*` | `DppAssignment`, `DppItem` | Daily Practice Problem sets tailored to syllabus & weak topics + daily streak update | Phase 6 |
| **15** | **Timed Examination System** | `services/exams/`, `/api/v1/exams/*` | `ExamTemplate`, `ExamTemplateSection`, `MarkingScheme`, `ExamAttempt`, `ExamResponse` | Distraction-free exam runner, question palette, mark-for-review, server timer, configurable marking engine | Phase 6 |
| **16** | **Adaptive Study Planner** | `services/planner/`, `/api/v1/planner/*` | `StudyPlan`, `StudyTask` | AI/rule-assisted weekly/daily schedule that rebalances missed tasks & weak subjects | Phase 7 |
| **17** | **Revision Management** | `services/planner/`, `/api/v1/revisions/*` | `RevisionSchedule` | 1d/3d/7d/21d spaced revision queue with confidence rating & overdue alerts | Phase 7 |
| **18** | **Performance Analytics** | `services/analytics/`, `jobs/analyticsRollup`, `/api/v1/analytics/*` | `PerformanceSnapshot`, `ExamAttempt`, `DppAssignment` | Recharts dashboards (Web) & native charts (Android): accuracy, speed, topic mastery radar | Phase 7 |
| **19** | **Exam Countdown** | `services/planner/`, `/api/v1/countdowns/*` | `ExamCountdown` | Primary & secondary exam countdown widgets, syllabus completion vs days remaining | Phase 7 |
| **20** | **Professional Learning** | `services/learning/`, `services/exams/` | `LearningTrack` (`PROFESSIONAL`), `ExamBoardConfig`, `StudyPlan` | Role-based skill tracks, certification prep schemas, lab/case-study question formats | Phase 8 |
| **21** | **External Integrations** | `services/integrations/`, `/api/v1/integrations/*` | `OAuthConnection`, `ExternalIntegration` | Encrypted OAuth PKCE flow for Google Calendar (study tasks), Google Drive (authorized docs), Notion | Phase 8 |
| **22** | **Notification Engine** | `services/notifications/`, `jobs/notificationJob`, `/api/v1/notifications/*` | `Notification`, `DevicePushToken` | In-app bell inbox, Android FCM push notifications, email digest, quiet-hours prefs | Phase 8 |
| **23** | **Motivation Centre** | `services/analytics/`, `/api/v1/motivation/*` | `StreakAndMotivation` | Study streaks, XP & milestone badges, consistency heatmaps, constructive study nudges | Phase 8 |
| **24** | **Admin Dashboard** | `/api/v1/admin/*`, `middleware/rbac` | `User`, `ExamBoardConfig`, `MarkingScheme`, `AuditLog`, `SystemSetting` | Web admin console: configurable exams/syllabuses/marking, PYQ bulk import, user/role admin, audit viewer | Phase 9 |
| **25** | **Testing & Deployment** | `tests/`, CI/CD workflows, Dockerfiles, EAS config | Test DB / Seed | Vitest, Supertest, Playwright, RNTL/Maestro, security checks, staged rollout | Continuous / Phase 9 |

---

## Cross-Segment Configurability Design
Every academic module (`6, 7, 12, 13, 14, 15, 16, 18, 20`) reads its rules from `LearningTrack`, `ExamBoardConfig`, `Subject`, `Topic`, and `MarkingScheme`:
- **School Learners:** Chapter-wise notes, board-style subjective + MCQ practice, revision schedules.
- **College Learners:** Semester subjects, PDF lecture/paper RAG tutor, mind maps, conceptual quizzes.
- **Competitive Exam Aspirants:** Strict negative marking (`+4/-1`, `+2/-0.66`), shift-wise PYQs, speed vs accuracy analytics, daily DPPs, exam countdowns.
- **Professional Learners:** Certification domain weightages, scenario-based MCQs, calendar-integrated evening/weekend study plans.
