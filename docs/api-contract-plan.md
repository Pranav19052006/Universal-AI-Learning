# Backend API Contract Plan (`/api/v1`) — UNIVERSAL AI LEARNING

**Base Path:** `/api/v1`  
**Transport:** HTTPS JSON (`application/json`), Server-Sent Events (`text/event-stream`) for AI Tutor streaming, Direct-to-Object-Storage pre-signed uploads for binaries.

---

## 1. Standard Response Envelope & Conventions

### Success Envelope
```json
{
  "success": true,
  "data": {},
  "meta": {
    "requestId": "req_01J...",
    "timestamp": "2026-11-28T09:15:00.000Z",
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 142,
      "totalPages": 8
    }
  }
}
```

### Error Envelope
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable error summary",
    "details": [
      { "field": "email", "issue": "Invalid email format" }
    ]
  },
  "meta": {
    "requestId": "req_01J...",
    "timestamp": "2026-11-28T09:15:00.000Z"
  }
}
```

### Standard HTTP Status Codes
- `200 OK` — Read/update/action success
- `201 Created` — Resource created
- `202 Accepted` — Async background job queued (e.g., PDF indexing, AI bulk generation)
- `400 Bad Request` / `422 Unprocessable Entity` — Zod schema or domain invariant violation
- `401 Unauthorized` — Missing, expired, or invalid access/refresh token
- `403 Forbidden` — Authenticated user lacks role permission or resource ownership
- `404 Not Found` — Entity absent or not visible to caller (avoid leaking existence of other users' records)
- `409 Conflict` — Duplicate email/mobile or invalid state transition (e.g., submitting already-submitted exam)
- `429 Too Many Requests` — Rate limit or daily AI quota exceeded

---

## 2. Endpoint Groups by Module

### 2.1 System & Health
| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/health` | Public | Liveness probe (returns app version & uptime) |
| `GET` | `/api/v1/health/ready` | Public | Readiness probe (verifies MySQL 8 connection) |

### 2.2 Authentication & Verification (`/auth`)
| Method | Path | Auth | Purpose |
|---|---|---|---|
| `POST` | `/api/v1/auth/register/email` | Public (Strict Rate Limit) | Register account with email + password; triggers email verification token |
| `POST` | `/api/v1/auth/register/mobile` | Public (Strict Rate Limit) | Register account with mobile number + password; dispatches OTP via SMS provider |
| `POST` | `/api/v1/auth/login` | Public (Strict Rate Limit) | Login via email or mobile + password; issues access JWT + refresh token (HttpOnly cookie for Web, token body for Mobile) |
| `POST` | `/api/v1/auth/refresh` | Refresh Token | Rotates refresh token; detects reuse & revokes token family |
| `POST` | `/api/v1/auth/logout` | Authenticated / Refresh | Revokes current session refresh token & clears cookie |
| `POST` | `/api/v1/auth/logout-all` | Authenticated | Revokes all refresh token families for current user |
| `POST` | `/api/v1/auth/verify-email` | Public | Verifies email token |
| `POST` | `/api/v1/auth/otp/send` | Public / Auth | Sends OTP for mobile verification or password reset (cooldown enforced) |
| `POST` | `/api/v1/auth/otp/verify` | Public / Auth | Verifies OTP code (max 5 attempts) |
| `POST` | `/api/v1/auth/password/forgot` | Public | Initiates password reset via email link or mobile OTP |
| `POST` | `/api/v1/auth/password/reset` | Public | Completes password reset & revokes all active refresh tokens |
| `GET` | `/api/v1/auth/me` | Authenticated | Returns current user identity, verification flags, role, and onboarding status |

### 2.3 Profile & Student Onboarding (`/users`, `/onboarding`)
| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/users/profile` | Authenticated | Fetch user profile, accessibility prefs, notification prefs |
| `PATCH` | `/api/v1/users/profile` | Authenticated | Update name, timezone, locale, reduced-motion & notification preferences |
| `POST` | `/api/v1/onboarding` | Authenticated | Save learner category (School/College/Competitive/Professional), primary track, target exam, daily minutes |
| `GET` | `/api/v1/onboarding` | Authenticated | Retrieve current onboarding configuration |

### 2.4 Public & Configurable Academic Catalog (`/catalog`)
| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/catalog/tracks` | Public | List active learning tracks across all 4 learner segments |
| `GET` | `/api/v1/catalog/exams` | Public | List configurable exams & default marking schemes |
| `GET` | `/api/v1/catalog/exams/:examId/syllabus` | Public | Retrieve subjects & hierarchical topic syllabus tree |

### 2.5 Storage & Learning Resources (`/resources`, `/folders`) — *Implemented in Part 6*
| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/resources/taxonomy` | Authenticated | List active Subjects, Exams, Chapters, Topics for metadata tagging |
| `GET` | `/api/v1/resources` | Authenticated (Owner) | List, search (`q`), filter (`type`, `status`, `folderId`, `subjectId`, `examId`, `chapterId`, `topicId`, `tag`, `bookmarked`), paginate |
| `POST` | `/api/v1/resources/upload` | Authenticated (Rate Limited) | Multipart upload (PDF, DOCX, PPTX, TXT, PNG/JPEG/WEBP) with magic-byte validation, SHA-256 duplicate detection, and async extraction/OCR job |
| `POST` | `/api/v1/resources/note` | Authenticated | Create personal study note or book reference & index into `extracted_contents` |
| `POST` | `/api/v1/resources/external` | Authenticated | Validate & save YouTube / educational website URL (SSRF-safe, no paywall/DRM bypass) |
| `GET` | `/api/v1/resources/:id` | Authenticated (Owner) | Get resource metadata, file metadata, tags, and latest processing job |
| `PATCH` | `/api/v1/resources/:id` | Authenticated (Owner) | Update title, description, folder, taxonomy links, bookmark, tags |
| `DELETE` | `/api/v1/resources/:id` | Authenticated (Owner) | Delete resource, extracted content, and stored file |
| `GET` | `/api/v1/resources/:id/status` | Authenticated (Owner) | Poll async processing job status & error details |
| `POST` | `/api/v1/resources/:id/retry` | Authenticated (Owner) | Enqueue a retry processing job for failed extractions |
| `GET` | `/api/v1/resources/:id/content` | Authenticated (Owner) | Retrieve extracted text organized by page/slide (shared with Part 7 AI Engine) |
| `GET` | `/api/v1/resources/:id/download` | Authenticated (Owner) | Protected file download / inline preview (`X-Content-Type-Options: nosniff`) |
| `GET/POST/PATCH/DELETE` | `/api/v1/folders/*` | Authenticated (Owner) | Manage student resource folders |

### 2.6 AI Tutor, Notes, Mind Maps & Flashcards (`/ai`, `/notes`, `/mindmaps`, `/flashcards`)
| Method | Path | Auth | Purpose |
|---|---|---|---|
| `POST` | `/api/v1/ai/tutor/sessions` | Authenticated | Create AI Tutor session scoped to optional topic or resource |
| `GET` | `/api/v1/ai/tutor/sessions` | Authenticated | List user's AI tutor sessions |
| `POST` | `/api/v1/ai/tutor/sessions/:id/messages` | Authenticated | Send prompt; returns RAG-grounded response (supports SSE streaming) |
| `POST` | `/api/v1/ai/generate/notes` | Authenticated | Generate structured Markdown notes from topic or indexed resource |
| `POST` | `/api/v1/ai/generate/mindmap` | Authenticated | Generate validated node-edge mind map JSON |
| `POST` | `/api/v1/ai/generate/flashcards` | Authenticated | Generate flashcard deck items from topic/resource |
| `POST` | `/api/v1/ai/generate/questions` | Authenticated | Generate practice questions aligned to configurable difficulty/exam |
| `GET/POST/PATCH/DELETE` | `/api/v1/notes/*` | Authenticated (Owner) | CRUD on study notes |
| `GET/POST/PATCH/DELETE` | `/api/v1/mindmaps/*` | Authenticated (Owner) | CRUD on mind maps |
| `GET/POST/DELETE` | `/api/v1/flashcards/decks/*` | Authenticated (Owner) | Manage flashcard decks & cards |
| `GET` | `/api/v1/flashcards/due` | Authenticated | Fetch cards due for spaced-repetition review |
| `POST` | `/api/v1/flashcards/:cardId/review` | Authenticated (Owner) | Submit SM-2 rating (`AGAIN`, `HARD`, `GOOD`, `EASY`) |

### 2.7 PYQ, DPP & Timed Examinations (`/pyq`, `/dpp`, `/exams`)
| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/pyq` | Authenticated | Filter PYQs by exam, year, shift, subject, topic, difficulty |
| `POST` | `/api/v1/pyq/:questionId/attempt` | Authenticated | Submit single PYQ practice check & view explanation |
| `GET` | `/api/v1/dpp/today` | Authenticated | Get or generate today's Daily Practice Problem set |
| `POST` | `/api/v1/dpp/:dppId/submit` | Authenticated (Owner) | Submit DPP answers & update streak |
| `GET` | `/api/v1/exams/templates` | Authenticated | Browse available mock/sectional/PYQ exam templates |
| `POST` | `/api/v1/exams/templates/:id/start` | Authenticated | Start timed exam attempt (server sets `startedAt`, `endsAt`; omits answer keys) |
| `PATCH` | `/api/v1/exams/attempts/:attemptId/responses` | Authenticated (Owner) | Autosave question responses & mark-for-review flags |
| `POST` | `/api/v1/exams/attempts/:attemptId/submit` | Authenticated (Owner) | Finalize attempt, evaluate via configurable `MarkingScheme`, return score & breakdown |
| `GET` | `/api/v1/exams/attempts/:attemptId/review` | Authenticated (Owner) | View solutions & question-by-question analytics post-submission |

### 2.8 Planner, Revision, Countdown, Analytics & Motivation
| Method | Path | Auth | Purpose |
|---|---|---|---|
| `POST` | `/api/v1/planner/generate` | Authenticated | Generate/rebalance adaptive study plan based on exam date & weak topics |
| `GET` | `/api/v1/planner/tasks` | Authenticated | List scheduled study tasks by date range |
| `PATCH` | `/api/v1/planner/tasks/:id` | Authenticated (Owner) | Mark task done / reschedule / trigger adaptive rebalance |
| `GET` | `/api/v1/revisions/due` | Authenticated | List topics due/overdue for spaced revision |
| `POST` | `/api/v1/revisions/:id/complete` | Authenticated (Owner) | Record revision confidence (1–5) & schedule next cycle |
| `GET/POST/PATCH/DELETE` | `/api/v1/countdowns/*` | Authenticated (Owner) | Manage exam countdown targets |
| `GET` | `/api/v1/analytics/overview` | Authenticated | Dashboard KPIs, accuracy trend, subject mastery, time-per-question |
| `GET` | `/api/v1/motivation/status` | Authenticated | Streaks, XP, weekly goal progress, milestone badges, study guidance |

### 2.9 External Integrations & Notifications (`/integrations`, `/notifications`)
| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/integrations` | Authenticated | List connected OAuth integrations & sync statuses |
| `POST` | `/api/v1/integrations/:provider/connect` | Authenticated | Initiate OAuth PKCE/state authorization URL |
| `GET` | `/api/v1/integrations/:provider/callback` | Authenticated / State | Exchange auth code, encrypt & store OAuth tokens server-side |
| `DELETE` | `/api/v1/integrations/:provider` | Authenticated (Owner) | Revoke & delete stored OAuth tokens |
| `GET` | `/api/v1/notifications` | Authenticated | Paginated in-app notifications + unread count |
| `PATCH` | `/api/v1/notifications/:id/read` | Authenticated (Owner) | Mark notification as read |
| `POST` | `/api/v1/notifications/devices` | Authenticated | Register/refresh Android FCM push token |

### 2.10 Administration (`/admin`) — `ADMIN` / `SUPER_ADMIN`
| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET/PATCH` | `/api/v1/admin/users` | Admin | Search users, suspend/activate accounts, manage roles (audited) |
| `POST/PATCH/DELETE` | `/api/v1/admin/catalog/*` | Admin / Moderator | Manage tracks, configurable exams, syllabuses, marking schemes |
| `POST` | `/api/v1/admin/pyq/import` | Admin / Moderator | Bulk validate & import PYQ datasets |
| `GET` | `/api/v1/admin/audit-logs` | Admin | Query immutable security & admin audit logs |
| `GET` | `/api/v1/admin/metrics` | Admin | Platform usage, AI token spend, queue health |

---

## 9. Part 7 — Complete AI Learning Engine Endpoints

All `/api/v1/ai/*` endpoints require a valid JWT access token (`Authorization: Bearer <token>`), apply server-side Gemini execution only (never exposing keys), enforce `aiRateLimiter` and daily per-user usage limits, and return explicit `503 AI_NOT_CONFIGURED` if `GEMINI_API_KEY` is missing.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/v1/ai/status` | Reports provider readiness, models, daily limit, and today's usage count |
| `POST` | `/api/v1/ai/tutor/ask` | Ask AI Doubt Tutor / trigger follow-up actions (`SIMPLER`, `EXAMPLE`, `ANALOGY`, `MATH_STEPS`, `CODE_EXPLAIN`) |
| `GET` | `/api/v1/ai/conversations` | List or search Tutor & Document Chat conversations (`kind`, `search`, `savedOnly`) |
| `GET` | `/api/v1/ai/conversations/:id` | Retrieve full conversation and message history |
| `PATCH` | `/api/v1/ai/conversations/:id/save` | Toggle `isSaved` on a conversation |
| `DELETE` | `/api/v1/ai/conversations/:id` | Delete a conversation |
| `PATCH` | `/api/v1/ai/messages/:id/bookmark` | Toggle `isBookmarked` on an assistant reply |
| `POST` | `/api/v1/ai/notes/generate` | Generate structured study notes across 10 formats |
| `GET` / `GET/:id` / `PATCH/:id` / `DELETE/:id` | `/api/v1/ai/notes/*` | Manage and inline-edit generated notes |
| `POST` | `/api/v1/ai/notes/:id/regenerate-section` | Regenerate one section of an existing note |
| `POST` | `/api/v1/ai/mind-maps/generate` | Generate hierarchical `MindMapNode` tree |
| `GET` / `GET/:id` / `DELETE/:id` | `/api/v1/ai/mind-maps/*` | List, view, and delete mind maps |
| `POST` | `/api/v1/ai/mind-maps/:id/regenerate-branch` | Regenerate a target branch node while preserving siblings |
| `POST` | `/api/v1/ai/flashcards/generate` | Generate a flashcard deck |
| `GET` / `GET/:id` / `DELETE/:id` | `/api/v1/ai/flashcards/decks*` | List, view, and delete decks |
| `PATCH` | `/api/v1/ai/flashcards/:id/mastery` | Update `KNOWN` / `REVISION` / `NEW` + SM-2 interval schedule |
| `POST` | `/api/v1/ai/quizzes/generate` | Generate AI Practice Quiz (`isAiGenerated: true`, all 7 types + `MIXED`) |
| `GET` / `GET/:id` / `DELETE/:id` | `/api/v1/ai/quizzes*` | List, view, and delete quizzes |
| `POST` | `/api/v1/ai/quizzes/:id/submit` | Submit & grade answers, auto-creating `RevisionItem`s for wrong answers |
| `POST` | `/api/v1/ai/document-chat/ask` | Document Q&A (RAG) across 1–5 user-owned resources with page citations |
| `GET` | `/api/v1/ai/revision` | List prioritized revision items |
| `POST` | `/api/v1/ai/revision/generate` | Generate personalized revision queue from weak signals & resources |
| `PATCH` | `/api/v1/ai/revision/:id` | Update revision status (`DUE`, `REVIEWED`, `MASTERED`) |

---

## 10. Part 8 — Examination Preparation Engine Endpoints (`/api/v1/exams/*`)

All `/api/v1/exams/*` endpoints require a valid JWT access token and strictly isolate student attempts, responses, bookmarks, incorrect questions, DPPs, and analytics by `req.auth.userId`.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/v1/exams/configs` | List configurable examinations with section marking rules & subjects |
| `GET` | `/api/v1/exams/configs/:id` | Fetch single configurable examination detail |
| `POST` | `/api/v1/exams/configs` | Create/update configurable examination (`EDUCATOR`, `ADMIN`, `SUPER_ADMIN` only) |
| `GET` | `/api/v1/exams/questions` | Multi-filter search across Question Bank & PYQs (`examId`, `isPyq`, `pyqYear`, `verificationStatus`, `difficulty`, `questionType`, `search`) |
| `GET` | `/api/v1/exams/questions/:id` | Get full question stem, options, source attribution, and solution |
| `POST` | `/api/v1/exams/questions` | Author authorized question (rejects `isAiGenerated` marked as `VERIFIED_PYQ`) |
| `POST` | `/api/v1/exams/dpp/generate` | Generate `DAILY`, `CHAPTER_WISE`, `MIXED_TOPIC`, `WEAK_TOPIC`, or `REVISION` DPP |
| `GET` / `GET/:id` | `/api/v1/exams/dpp*` | List and inspect student's DPP sets |
| `POST` | `/api/v1/exams/dpp/:id/submit` | Submit & grade DPP, recording mistakes to `incorrect_questions` |
| `GET` / `POST` / `GET/:id` | `/api/v1/exams/mock-tests*` | List, assemble, and inspect mock tests (Full-Length, Subject, Chapter, Sectional, Custom, PYQ, AI Mock) |
| `POST` | `/api/v1/exams/attempts/start` (and `/sessions/start`) | Start timed CBT attempt with frozen `configSnapshot` and server `endsAt` |
| `GET` / `GET/:id` | `/api/v1/exams/attempts*` | List or fetch attempt (auto-submits cleanly if `endsAt` elapsed) |
| `PATCH` | `/api/v1/exams/attempts/:id/responses` | Save answer, mark for review, or log question timing |
| `POST` | `/api/v1/exams/attempts/:id/submit` | Finalize attempt & compute objective/subjective evaluation + breakdowns |
| `GET` / `POST` | `/api/v1/exams/collections` | Manage personal question collections |
| `GET` / `POST` / `DELETE` | `/api/v1/exams/bookmarks*` | Bookmark questions with optional collection and personal notes |
| `GET` / `PATCH` | `/api/v1/exams/incorrect*` | Review missed questions, add notes, or mark mastered |
| `GET` | `/api/v1/exams/analytics` | Compute accuracy, subject/chapter/topic performance & progression without fake cohort percentiles |

---

## 11. Part 9 — Smart Study Planner, Revision Engine & Analytics APIs (`/api/v1/planner/*`)

All endpoints require authentication (`Authorization: Bearer <token>`) and isolate every goal, plan, task, session, revision schedule, weak topic, and analytical metric by `req.auth.userId`.

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` / `GET` | `/api/v1/planner/goals` | Create/update/list active learning goals (incl. `skillTags` for Part 10) |
| `PUT` / `GET` | `/api/v1/planner/availability` | Configure daily study hours, preferred slot, weekly holidays, and off-dates |
| `POST` / `GET` / `DELETE` | `/api/v1/planner/plans*` | Generate capacity-capped Daily/Weekly/Monthly/Exam/Revision plans, list or delete plans |
| `POST` | `/api/v1/planner/plans/adapt` | Propose (`confirmApply: false`) or execute (`confirmApply: true`) adaptive rescheduling preserving completed tasks |
| `PATCH` | `/api/v1/planner/tasks/:id` | Update task completion status (auto-logs `StudySession` & emits reminder on missed) |
| `POST` / `GET` | `/api/v1/planner/sessions` | Log and list live study sessions |
| `PUT` / `GET` | `/api/v1/planner/syllabus` | Update and query per-topic syllabus completion (`NOT_STARTED`, `IN_PROGRESS`, `COMPLETED`, `NEEDS_REVISION`) |
| `POST` / `GET` | `/api/v1/planner/milestones` / `/countdown` | Create exam checkpoints & fetch exam days-remaining countdown |
| `GET` / `POST` | `/api/v1/planner/revisions` | Sync deduplicated SM-2 queue across Part 7 flashcards & Part 8 mistakes, or manually schedule |
| `POST` | `/api/v1/planner/revisions/:id/rate` | Record spaced-repetition rating (`AGAIN`, `DIFFICULT`, `GOOD`, `EASY`) |
| `GET` | `/api/v1/planner/weak-topics` | Retrieve confidence-scored weak topic insights with recommended actions |
| `GET` | `/api/v1/planner/analytics` | Retrieve comprehensive Study, Practice, Exam & Revision analytics |
| `POST` | `/api/v1/planner/assistant/ask` | Query record-grounded AI Study Assistant ("What should I study today?", etc.) |
| `GET` | `/api/v1/planner/reminders` | List scheduled reminder events synced to `notifications` |

---

## 12. Part 11 — Notifications, Reminders, Motivation, Support & Administration

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` / `GET/:id` / `PATCH/:id/read` / `POST /read-all` / `DELETE/:id` | `/api/v1/notifications*` | Full Notification Centre inbox, category filtering, read state & deletion |
| `GET` / `PUT` | `/api/v1/notifications/preferences` | Notification channels, quiet hours, timezone, frequency & category opt-ins |
| `GET` / `POST` / `DELETE` | `/api/v1/notifications/push-status` & `/devices*` | Firebase FCM status check & Android/Web push token lifecycle |
| `GET` | `/api/v1/notifications/announcements` | Published platform announcements |
| `GET` / `POST` / `PATCH/:id` / `DELETE/:id` / `POST /process` | `/api/v1/reminders*` | Configurable smart reminders & duplicate-safe processing honoring quiet hours |
| `GET` / `GET /earned` / `GET /streaks` / `POST /streaks/checkin` / `GET /motivation` | `/api/v1/achievements*` | Evidence-verified achievements, timezone streaks, points & motivation dashboard |
| `POST` / `GET` / `GET/:id` / `POST/:id/responses` | `/api/v1/support/tickets*` | Student support tickets & responses (internal notes stripped for students) |
| `GET` / `PATCH` / `POST` | `/api/v1/admin/*` | RBAC (`ADMIN` / `SUPER_ADMIN`): overview, students, content, PYQ verification, announcements, broadcasts, support & audit logs |
