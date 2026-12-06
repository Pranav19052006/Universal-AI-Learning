# Testing Strategy, Implementation Roadmap & Risks — UNIVERSAL AI LEARNING

---

## 1. Comprehensive Testing Strategy

| Layer | Tools | Scope & Quality Gate |
|---|---|---|
| **Shared & Unit Tests** | **Vitest** | Design tokens, SM-2 spaced repetition math, configurable marking scheme evaluator (`+4/-1`, partial, numerical tolerance), Zod validators, encryption helpers (`AES-256-GCM`). |
| **Backend Integration & API Contract** | **Vitest + Supertest** (against test MySQL 8 schema) | Auth flows (register, login, refresh token rotation & reuse revocation), RBAC enforcement (`403` on wrong role), **user-level isolation tests** (User A cannot read/mutate User B's notes, files, or exam attempts), timed exam answer-key stripping & server-side timer enforcement. |
| **AI & RAG Guardrail Tests** | **Vitest (Mocked `AIProvider`)** | Deterministic tests verifying Zod structured-output parsing, fallback handling on malformed AI JSON, prompt-boundary formatting, and rejection of DRM/unauthorized flags. |
| **Web End-to-End (E2E)** | **Playwright** | Splash sequence + Skip + Reduced Motion across Desktop/Tablet/Mobile viewports, public navigation, Login/Register/Logout flows, onboarding, timed exam taking, and Recharts analytics rendering. |
| **Android Testing** | **Jest + React Native Testing Library (RNTL)** + **Maestro / Detox** | Splash animation & reduced-motion fallback, SecureStore token persistence mock, navigation tab guards, portrait responsiveness, touch targets. |
| **Security & Static Checks** | ESLint, TypeScript `tsc --noEmit`, Secret-leak CI check | Zero `GEMINI_API_KEY` or server secrets in `apps/web` / `apps/mobile`; `prisma migrate status` clean; dependency vulnerability audit (`npm audit`). |

---

## 2. Phased Implementation Roadmap

### Phase 1 — Architecture & Specification *(Current Phase)*
- Workspace inspection, monorepo folder skeleton, `.gitignore`, `.env.example`, and full architecture documentation (`docs/*`, `README.md`).
- **Exit Gate:** Human review & approval of architecture, DB schema, dependencies, and open decisions.

### Phase 2 — Shared Design System & Brand Splash Experience
- Initialize `packages/shared` (centralized colors `#071B45`, `#102C5C`, `#3B82F6`, `#FFFFFF`, `#C5D7FF`, typography, spacing, animation constants).
- Initialize `apps/web` (Vite + React + TS + Tailwind + React Router + Lucide) with animated 7-step splash, replaceable circular `VIDYA × VIGYAN` logo placeholder, public navigation, and auth route placeholders.
- Initialize `apps/mobile` (Expo + React Native + TS + Expo Router) with native animated splash, skip & reduced-motion support, low-end optimization, and auth/welcome route placeholders.

### Phase 3 — Core Backend, MySQL 8 & Authentication System
- Initialize `apps/server` (Express + TS), Prisma schema (`User`, `UserProfile`, `RefreshToken`, `VerificationOtp`, `AuditLog`), MySQL migrations & seed.
- Implement Argon2id hashing, JWT access + rotating refresh tokens, email verification, mobile OTP adapter, password reset, RBAC, rate limiting, and wire Web & Android auth screens end-to-end.

### Phase 4 — Onboarding, Configurable Catalog & Learning Resources
- Implement `LearningTrack`, `ExamBoardConfig`, `MarkingScheme`, `Subject`, `Topic`, `LearnerOnboarding`.
- Implement signed S3/Cloudinary file uploads, `FileAsset`, `LearningResource`, rights attestation, and async PDF text extraction & chunking pipeline.

### Phase 5 — AI Provider, RAG Tutor, Notes, Mind Maps & Flashcards
- Build server-side `AIProvider` + `GeminiProvider` + embedding retrieval (`DocumentChunk` scoped by `userId`).
- Ship AI Tutor (streaming + citations), AI Study Notes, interactive Mind Maps, Flashcards with SM-2 spaced repetition, and AI Question Generation.

### Phase 6 — PYQ Database, DPP System & Timed Examinations
- Build PYQ search/filter engine, Daily Practice Problem (DPP) generator & streak tracking.
- Build server-timed `ExamAttempt` engine with autosave, question palette, mark-for-review, and configurable `MarkingScheme` evaluation.

### Phase 7 — Adaptive Study Planner, Revision, Countdowns & Analytics
- Implement adaptive `StudyPlan` + `StudyTask` generator/rebalancer, `RevisionSchedule`, `ExamCountdown`.
- Build `PerformanceSnapshot` rollup jobs and Recharts / mobile performance dashboards.

### Phase 8 — Professional Learning, Integrations, Notifications & Motivation
- Add Professional learning track features, encrypted OAuth integrations (Calendar/Drive/Notion), Notification Engine (In-app + FCM Push + Email), and Motivation Centre (streaks, XP, badges).

### Phase 9 — Admin Dashboard, Security Hardening & Production Deployment
- Build Admin console (exam/marking builder, PYQ importer, user/role management, audit log viewer).
- Execute full Playwright, Supertest, RNTL/Maestro, security audit, Docker + EAS Build + MySQL deployment setup.

---

## 3. Technical Risks & Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| **RAG Vector Search Performance in MySQL 8** | MySQL 8 lacks native HNSW vector indexing (unlike pgvector/Qdrant), slowing similarity search at large scale. | Store chunk metadata in MySQL (`document_chunks`) and pre-filter strictly by `userId`/`resourceId` first (small per-user corpus); abstract `VectorIndex` interface so Qdrant/Pinecone/MySQL Vector (if available) can plug in without changing services. |
| **Expo + npm Workspaces Metro Resolution** | Monorepo symlink issues on Windows can break Metro bundler in `apps/mobile`. | Configure Expo's `metro.config.js` `watchFolders` and `nodeModulesPaths` explicitly for workspace root + avoid hoisting conflicts for React Native core packages. |
| **PDF Extraction Quality (Scanned / Math Formulas)** | Standard text parsers (`pdf-parse`) struggle with scanned PDFs or complex STEM equations. | Start with digital-text PDF extraction + page boundary tracking; route scanned/complex pages through Gemini multimodal extraction behind explicit user quota limits. |
| **Timed Exam Clock Drift & Offline Blips (Mobile)** | Client clock tampering or temporary mobile disconnect during a timed exam. | Server stores authoritative `startedAt` and `endsAt`; clients sync remaining delta via server timestamps, autosave responses incrementally, and allow a small configurable submission grace window (e.g., 15s). |
| **Gemini API Latency / Rate Limits / Cost Spikes** | Slow tutor responses or unexpected token bills. | Use streaming SSE for chat, `gemini-2.5-flash` as default for high-volume tasks, strict per-user daily token quotas in `system_settings`, and response caching for identical curated syllabus queries. |

---

## 4. Questions Requiring Human Decisions (Before Phase 2+)

1. **Object Storage Provider:** Do you prefer **AWS S3 / Cloudflare R2** (S3-compatible) or **Cloudinary** for file/PDF uploads?
2. **SMS / Mobile OTP Provider:** Which provider will be used in staging/production (e.g., **Twilio**, **MSG91**, **Firebase Phone Auth**), and should local dev use a console-logged sandbox OTP adapter?
3. **Email Provider:** Will transactional emails use **SMTP**, **Resend**, **AWS SES**, or **SendGrid**?
4. **Vector Search at Scale:** For RAG embeddings, are you comfortable starting with **per-user MySQL-filtered cosine similarity** (zero extra infra) with an adapter ready for Qdrant/Pinecone later, or do you want a dedicated vector DB from Phase 5?
5. **Redis / Job Queue:** Should background jobs (PDF indexing, FCM push, analytics rollups) start with a **MySQL-backed job queue** (simpler hosting) or **Redis + BullMQ**?
6. **Official `VIDYA × VIGYAN` Circular Logo & Target Exam Seed List:** Please share the official circular logo file when ready (anytime before release), and confirm the initial set of School/College/Competitive/Professional exams to include in the Phase 4 seed data.
