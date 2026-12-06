# Development Status — UNIVERSAL AI LEARNING

**Brand:** Powered by VIDYA × VIGYAN  
**Last Updated:** 2026-11-28

---

## Completed Milestones

### Part 1 — Architecture & Specifications
- Monorepo topology (`apps/web`, `apps/mobile`, `apps/server`, `packages/shared`, `docs/`, `tests/`).
- Architecture, MySQL 8 DB design, `/api/v1` API contract, security plan, UI design system, 25-module breakdown, and phased roadmap documented under `docs/`.

### Part 2 — Full-Stack Project Setup, Backend & MySQL Database
- `@universal-ai-learning/shared`: Centralized brand tokens (`BRAND_COLORS`, `BRAND_IDENTITY`) and TypeScript contracts (`User`, `UserRole`, `ApiResponse`, `ApiErrorResponse`, `PaginationMeta`, `AuthResponse`, `PublicExamCatalogItem`).
- `apps/server`: Express + TypeScript modular monolith (`/api/v1`), Zod request validation, Pino structured logging with secret redaction, Helmet security headers, CORS allowlist, rate limiting, centralized error handler, and live DB-checking `GET /api/v1/health`.
- Prisma + MySQL 8: Complete 16-table initial schema (`apps/server/prisma/schema.prisma`), initial SQL migration (`apps/server/prisma/migrations/0001_init/migration.sql`), and safe idempotent seed script (`apps/server/prisma/seed.ts`).
- `apps/web` & `apps/mobile`: Vite + React + Tailwind CSS v4 and Expo + Expo Router Android scaffolds wired to `@universal-ai-learning/shared`.

### Part 3 — Authentication, Security & User Profiles
- **Backend (`/api/v1/auth/*`, `/api/v1/users/*`):**
  - Registration with full name, email, country code + mobile number, strong password (`bcryptjs` cost 12), confirm password, terms acceptance, and duplicate rejection (`409`).
  - Login via email or mobile number + password, `SUSPENDED` account checks, `ONBOARDING` vs `DASHBOARD` routing state.
  - Short-lived JWT access tokens + hashed opaque refresh tokens in `user_sessions` with token rotation and family-wide reuse revocation.
  - Web `HttpOnly`, `SameSite=Lax` refresh cookies with CSRF guard (`Origin` + `X-Requested-With`); Android `expo-secure-store` token persistence.
  - Email verification, mobile 6-digit OTP verification (expiry, 5-attempt limit, 60s resend cooldown) via configurable adapters (`SmtpEmailProvider` / `DevConsoleEmailProvider`, `ConfiguredSmsProvider` / `DevConsoleSmsProvider`).
  - Forgot/reset password with non-enumerating responses, single-use expiry tokens, and session revocation.
  - RBAC middleware (`STUDENT`, `EDUCATOR`, `MODERATOR`, `ADMIN`, `SUPER_ADMIN`) preventing self-role elevation during registration.
  - Authenticated user profile view/edit, password change, and magic-byte-validated avatar image upload (`POST /api/v1/users/me/profile-image`).
- **Web & Android UIs:**
  - Web pages (`/register`, `/login`, `/verify-email`, `/verify-mobile`, `/forgot-password`, `/reset-password`, `/onboarding`, `/dashboard`, `/profile`) with `ProtectedRoute` and memory-only access tokens.
  - Android Expo Router screens (`(auth)/*` and `(app)/*`) with `expo-secure-store`, `expo-image-picker`, keyboard-aware forms, and native password visibility toggles.

### Part 4 — Website Frontend & Public Landing Page
- Animated Royal Navy (`#071B45`) splash overlay (`SplashOverlay`) with `VIDYA × VIGYAN` circular logo placeholder, `Skip Intro`, and `prefers-reduced-motion` support.
- Responsive `Navbar` (desktop horizontal bar + accessible mobile hamburger menu + authenticated user menu) and `Footer`.
- Public landing page & dedicated routes: Hero with subtle animated educational cards, 4 Learner Categories (School, College, Competitive, Professional), 10 AI Features (transparently labelled with rollout phases), Configurable Examination Centre connected to `GET /api/v1/catalog/exams` (8 exam categories + search), Professional Learning (12 tracks + permitted integration summaries), How It Works (`LEARN → EXPLORE → PRACTICE → ANALYSE → IMPROVE → ACHIEVE`), Why Choose Us, accessible FAQ accordion, About UNIVERSAL AI LEARNING & VIDYA × VIGYAN, Contact inquiry preview, Privacy Policy, and Terms & Conditions.
- Per-route SEO metadata (`usePageMeta` + Open Graph tags in `index.html`) and route-level `React.lazy` code splitting.

### Part 5 — Native Android Application (Expo)
- Animated Royal Navy (`#071B45`) splash screen (`AnimatedSplash`) with `AccessibilityInfo.isReduceMotionEnabled()` support, once-per-launch guard, and Welcome screen (`/(auth)/welcome`).
- Comprehensive onboarding (`/(app)/onboarding`) collecting learner category, level, institution, interests, target exam, preferred language, daily minutes, target date, and skip option.
- Bottom tab navigation (`Home`, `Learn`, `Practice`, `Planner`, `Profile`) plus dedicated screens for `AI Tutor`, `Exam Runner`, `Notifications`, `Settings`, `Resource Library`, and `Resource Detail`.
- Environment-based API resolution (`EXPO_PUBLIC_API_BASE_URL` required in production builds; SecureStore refresh-token rotation & session revocation handling).

### Part 6 — Learning Resource Management & Intelligent Document Processing
- **MySQL / Prisma Models:** Added `ResourceFolder`, `ResourceFile`, `ExtractedContent`, `ResourceProcessingJob`, `ResourceTag`, `ResourceTagOnResource`, and extended `LearningResource`.
- **Async Document Pipeline (`UPLOAD → VALIDATE → STORE → EXTRACT TEXT → OCR IF REQUIRED → SAVE CONTENT → COMPLETE`):**
  - PDF page-by-page extraction via `pdfjs-dist` (`legacy/build/pdf.mjs`).
  - DOCX extraction via `mammoth`, PPTX slide-by-slide extraction via `jszip`, UTF-8 TXT processing, and image OCR via `tesseract.js`.
  - Scanned PDF detection (`OCR_REQUIRED` diagnostic when embedded text layer is absent), retry support (`POST /resources/:id/retry`), and SHA-256 duplicate upload detection/recovery.
- **External URLs:** SSRF-safe validation (`validateExternalLearningUrl`), YouTube oEmbed metadata retrieval, and transparent transcript-unavailability reporting without bypassing paywalls or DRM.
- **Part 7 Readiness:** `ExtractedContentService.getResourceContentForAI(userId, resourceId)` prepares page-indexed document text for Part 7 AI Notes, Mind Maps, Flashcards, Question Generation, and Doubt Solving.
- **Web & Android Resource UIs:** Web drag-and-drop upload with progress, grid/list views, search/filters, inline preview, and detail page (`/resources`, `/resources/:id`); Android `expo-document-picker` upload with progress, library filters, and detail viewer (`/(app)/resources`, `/(app)/resource-detail`).

### Part 7 — Complete AI Learning Engine
- **Shared Contracts (`packages/shared/src/types/ai.ts`):** Types for AI Tutor conversations/follow-ups, 10 note formats, interactive `MindMapNode` trees, SM-2 Flashcards, 7-format AI Practice Quizzes (`isAiGenerated: true`), RAG `AICitation`s, `RevisionItemDTO`, and `AIStatusResponse`.
- **Database Schema (`apps/server/prisma/schema.prisma` + `0001_init/migration.sql`):** Added 11 models (`DocumentChunk`, `AIConversation`, `AIMessage`, `GeneratedNote`, `MindMap`, `FlashcardDeck`, `Flashcard`, `GeneratedQuiz`, `GeneratedQuestion`, `AIUsageLog`, `RevisionItem`) with user/resource/exam/subject/topic foreign keys.
- **Backend AI Services (`apps/server/src/services/ai/*`, `/api/v1/ai/*`):** Server-side `GeminiAIProvider`, `RetrievalService` RAG chunking & scoring, `AITutorService`, `NotesGeneratorService`, `MindMapService`, `FlashcardService` (with SM-2 scheduling), `QuizGeneratorService` (pushing weak items to Revision Assistant), `DocumentChatService`, and `RevisionAssistantService`. Honest `503 AI_NOT_CONFIGURED` when `GEMINI_API_KEY` is unset and per-user daily quota enforcement via `ai_usage_logs`.
- **Web & Android AI UIs:** Dedicated Web workspace (`/ai`, `/ai/tutor`, `/ai/notes` with `jspdf` PDF export, `/ai/mind-maps`, `/ai/flashcards`, `/ai/quizzes`, `/ai/document-chat`, `/ai/revision`, `/ai/saved`) and Native Android screens (`/(app)/ai-hub`, `ai-tutor`, `ai-notes`, `ai-mindmaps`, `ai-flashcards`, `ai-quiz`, `ai-doc-chat`, `ai-revision`, `ai-saved`).

### Part 8 — Complete Examination Preparation Engine
- **Shared Contracts & Prisma Schema (`packages/shared/src/types/exam.ts`, `apps/server/prisma/schema.prisma`, `0001_init/migration.sql`):** Extended `Question` and `TestAttempt`, added `ExamSubject`, `ExamSection`, `QuestionOption`, `QuestionSource`, `QuestionVerification`, `DailyPracticeSet`, `DailyPracticeQuestion`, `MockTest`, `MockTestSection`, `TestResponse`, `TestResult`, `QuestionCollection`, `QuestionBookmark`, and `IncorrectQuestion`.
- **Backend Exam Engine (`/api/v1/exams/*`):**
  - Configurable examination marking schemes (`ExamSection`) snapshotted into `TestAttempt.configSnapshotJson` at test start.
  - Universal Question Bank & PYQ repository with strict 3-way verification labels (`VERIFIED_PYQ`, `UNVERIFIED_IMPORTED`, `AI_GENERATED`) blocking AI items from masquerading as verified PYQs.
  - DPP engine supporting `DAILY`, `CHAPTER_WISE`, `MIXED_TOPIC`, `WEAK_TOPIC`, and `REVISION` sets with optional Gemini generation.
  - Server-timed CBT Mock Exam runner with palette state, answer persistence, timer expiry `AUTO_SUBMITTED` enforcement, deterministic objective + AI-estimated subjective evaluation notices, bookmark collections, mistake bank, and analytics reporting (without fabricated comparative ranks).
- **Web & Android Exam UIs:** Web pages (`/exams`, `/exams/questions`, `/exams/pyqs`, `/exams/dpp`, `/exams/mock-tests`, `/exams/attempts/:id`, `/exams/attempts/:id/result`, `/exams/bookmarks`, `/exams/incorrect`, `/exams/analytics` with Recharts visualizations) and Native Android screens (`exam-runner`, `exam-bank`, `exam-dpp`, `exam-bookmarks`, `exam-incorrect`, `exam-analytics`, wired from `/(app)/(tabs)/practice`).

### Part 9 — Smart Study Planner, Revision Engine & Student Analytics
- **Shared Contracts & Prisma Schema (`packages/shared/src/types/planner.ts`, `apps/server/prisma/schema.prisma`):** Added `LearningGoal` (with `skillTags` for Part 10), `StudyAvailability`, extended `StudyPlan`, `StudyPlanTask`, `StudySession`, `SyllabusProgress`, `TopicMastery`, deduplicated `RevisionSchedule`, `RevisionAttempt`, `StudentAnalytics`, `StudyReminder`, and `ExamMilestone`.
- **Backend Planner, Revision & Analytics (`/api/v1/planner/*`):**
  - Capacity-capped Daily/Weekly/Monthly/Exam plan generator honoring daily study hours and holidays.
  - Two-step Adaptive Rescheduler (`confirmApply: false` -> confirmation proposal -> `confirmApply: true`) preserving completed tasks.
  - Deduplicated SM-2 Revision Engine syncing Part 7 flashcards, Part 8 missed questions, and bookmarks across `AGAIN`, `DIFFICULT`, `GOOD`, `EASY`.
  - Confidence-thresholded Weak Topic detection, real comprehensive Study/Practice/Exam/Revision analytics, record-grounded Study Assistant, and `StudyReminder` -> `Notification` handoff for Part 11.
- **Web & Android UIs:** 10 Web screens (`/planner`, `/planner/schedule`, `/planner/weekly`, `/planner/monthly`, `/planner/goals`, `/planner/syllabus`, `/planner/revisions`, `/planner/weak-topics`, `/planner/countdown`, `/planner/analytics`) and Native Android screens (`(tabs)/planner`, `planner-goals`, `planner-schedule`, `planner-syllabus`, `planner-revisions`).

### Part 11 — Notifications, Motivation, Achievements & Administration
- **Shared Contracts & Prisma Schema (`packages/shared/src/types/engagement.ts`, `apps/server/prisma/schema.prisma`, `0001_init/migration.sql`):** Extended `Notification` / `NotificationCategory`, added `NotificationPreference`, `NotificationDevice`, `NotificationDelivery`, `Reminder`, `Achievement`, `UserAchievement`, `StudentStreak`, `StudentPoints`, `Announcement`, `SupportTicket`, `SupportResponse`, and `AdminActivityLog`.
- **Notification, Push, Email & Smart Reminder Engine (`/api/v1/notifications/*`, `/api/v1/reminders/*`):**
  - Unified notification inbox, quiet-hour deferral (including overnight spans in user timezone), duplicate prevention (`dedupeKey`), FCM HTTP v1 push provider (`FIREBASE_*`), templated SMTP email notifications (`nodemailer`), and periodic reminder processing loop.
- **Motivation, Genuine Achievements & Streaks (`/api/v1/achievements/*`):**
  - Verified database-backed badge unlocks, timezone-safe calendar streaks, points/level ledger, and non-shaming daily/weekly encouragement.
- **Support & Protected Administration (`/api/v1/support/*`, `/api/v1/admin/*`):**
  - Ownership-isolated student support tickets & responses (stripping admin internal notes), role-enforced (`ADMIN` / `SUPER_ADMIN`) dashboard, student status moderation, PYQ source/year verification, announcements, broadcast delivery diagnostics, system monitoring, and audit logs.
- **Web & Android UIs:** `NotificationBell` component + 16 Web screens (`/notifications/*`, `/motivation/*`, `/support/*`, `/admin/*`) and 8 Native Android screens (`notifications`, `notification-preferences`, `study-reminders`, `motivation`, `achievements`, `streaks`, `support`, `support-tickets`).

---

## Current Limitations & Pending External Setup
- **Local MySQL Credentials:** MySQL Server 8.0 is installed on the host, but no `.env` file with user credentials is configured yet. Consequently, `GET /api/v1/health` truthfully reports `database.status = "disconnected"` and `GET /api/v1/catalog/exams` returns `503 DATABASE_UNAVAILABLE` until `.env` is configured and migrations/seed are run.
- **Gemini API Key:** `GEMINI_API_KEY` is optional in `.env`; when unset, `GET /api/v1/ai/status` reports `configured: false` and AI generation endpoints explicitly return `503 AI_NOT_CONFIGURED` (while record-grounded Study Assistant automatically provides honest local record synthesis when unconfigured).
- **Email & SMS Delivery:** SMTP and SMS provider credentials are not configured; non-production development adapters are active and clearly indicate that real emails/SMS messages are not delivered.
- **Upcoming Modules (Part 10+):** Professional Learning & External Integrations, Notifications/Engagement Engine, and Final Production Deployment remain scheduled for Parts 10–12.
