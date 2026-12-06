# System & Technical Architecture — UNIVERSAL AI LEARNING

**Product:** UNIVERSAL AI LEARNING  
**Brand Attribution:** Powered by VIDYA × VIGYAN  
**Document Status:** Phase 1 Architecture Specification (Pending Approval)

---

## 1. Architectural Vision & Core Principles

**UNIVERSAL AI LEARNING** is a cross-platform, AI-native learning and examination preparation ecosystem serving four learner segments: **School**, **College**, **Competitive Examinations**, and **Professional Learners**.

### Design Principles
1. **Single Source of Truth Backend:** Web (`apps/web`) and Android (`apps/mobile`) are pure client surfaces communicating exclusively with the versioned `/api/v1` backend (`apps/server`). No business logic, scoring, AI keys, or DB credentials exist on clients.
2. **Modular Monolith First:** `apps/server` is structured as a strict modular monolith with clean domain boundaries (`services/*`), enabling simple deployment and atomic database transactions in MySQL 8 while preserving clear extraction seams if high-throughput modules (e.g., AI ingestion workers or timed exam telemetry) later become independent services.
3. **Configurable Academic Domain:** Examinations, syllabuses, marking schemes (positive/negative/partial/sectioned), and learning tracks are data-driven in MySQL rather than hardcoded.
4. **Security & Isolation by Default:** Every user-owned entity enforces `userId` ownership checks at the repository/service layer, strict input validation via Zod, and zero client-side secret exposure.
5. **Cross-Platform Brand Consistency, Platform-Native UX:** Shared design tokens (`packages/shared`) enforce unified brand identity (`#071B45` Royal Navy Blue), while Web uses desktop-first responsive layouts and Android uses touch-friendly native navigation.

---

## 2. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Clients["Client Surfaces (Zero Direct DB/AI Access)"]
        Web["Web App<br/>React + Vite + TS + Tailwind<br/>React Router + Lucide + Recharts"]
        Android["Android App<br/>React Native + Expo + TS<br/>Expo Router + SecureStore"]
        Shared["packages/shared<br/>Design Tokens, API Types,<br/>Zod Schemas, Brand Constants"]
    end

    subgraph Edge["Edge / Ingress"]
        CDN["CDN / Static Hosting (Web)"]
        LB["Reverse Proxy / HTTPS / TLS<br/>Rate Limiting + CORS + Security Headers"]
    end

    subgraph Backend["apps/server (Node.js + Express + TypeScript Modular Monolith)"]
        API["/api/v1 REST Gateway<br/>Auth, RBAC, Validation, Audit"]
        Services["Domain Services<br/>ai | learning | exams | pyq<br/>planner | analytics | integrations | notifications"]
        Jobs["Background Workers / Jobs<br/>PDF Chunking, Embeddings,<br/>Email/OTP, FCM Dispatch, Streaks"]
    end

    subgraph Data["Data & External Providers"]
        MySQL[("MySQL 8 + Prisma ORM<br/>Relational Data + Metadata")]
        Storage[("S3-Compatible / Cloudinary<br/>Encrypted File Storage")]
        Gemini["Google Gemini API<br/>(Chat, Structured JSON, Embeddings)"]
        FCM["Firebase Cloud Messaging<br/>(Android Push)"]
        Comm["Email (SMTP/API) &<br/>Mobile OTP Provider"]
        ExtOAuth["External Platforms<br/>(Calendar, Drive, Notion, etc.)"]
    end

    Web --> CDN
    Web --> LB
    Android --> LB
    Shared -.-> Web
    Shared -.-> Android
    Shared -.-> API

    LB --> API
    API --> Services
    Services --> MySQL
    Services --> Jobs
    Services --> Storage
    Services --> Gemini
    Jobs --> MySQL
    Jobs --> Storage
    Jobs --> Gemini
    Jobs --> FCM
    Jobs --> Comm
    Services --> ExtOAuth
```

---

## 3. Monorepo Topology

```text
universal-ai-learning/
├── apps/
│   ├── web/                  # React + Vite + TypeScript + Tailwind CSS web platform
│   ├── mobile/               # React Native + Expo + Expo Router Android app
│   └── server/               # Node.js + Express + TypeScript modular monolith
│       ├── prisma/           # schema.prisma, migrations/, seed.ts
│       └── src/
│           ├── config/       # Env validation (Zod), logger, cors, rate limits, DB/AI clients
│           ├── controllers/  # Thin HTTP adapters (parse request -> call service -> format envelope)
│           ├── routes/       # Express routers mounted under /api/v1
│           ├── middleware/   # Auth JWT, RBAC, error handler, request ID, audit, upload guard
│           ├── validators/   # Request/response Zod schemas
│           ├── repositories/ # Prisma data-access layer enforcing userId isolation
│           ├── services/
│           │   ├── ai/            # Provider abstraction, RAG retrieval, structured outputs
│           │   ├── learning/      # Resources, PDF processing, notes, mind maps, flashcards
│           │   ├── exams/         # Configurable exams, timed attempts, scoring engine
│           │   ├── pyq/           # PYQ search, tagging, DPP generation & streaks
│           │   ├── planner/       # Adaptive study planner, spaced revision, exam countdowns
│           │   ├── analytics/     # Performance snapshots, weak-topic radar, motivation metrics
│           │   ├── integrations/  # OAuth connectors (encrypted token storage & sync)
│           │   └── notifications/ # In-app inbox, FCM push, email & OTP dispatchers
│           ├── jobs/         # Async job handlers (PDF indexing, notifications, rollups)
│           └── utils/        # Crypto, pagination, date/timezone helpers, error classes
├── packages/
│   └── shared/               # Shared design tokens, TypeScript DTOs, role/enum constants
├── docs/                     # Phase 1 architecture & specification documents
├── tests/                    # Cross-app E2E (Playwright) and contract test suites
├── .env.example
├── .gitignore
├── package.json              # npm workspaces root
└── README.md
```

---

## 4. Backend Architecture (`apps/server`)

### 4.1 Strict Request Lifecycle
`Route` → `Rate Limiter` → `Auth & RBAC Middleware` → `Zod Validator Middleware` → `Controller` → `Domain Service` → `Repository (Prisma)` → `MySQL 8`

1. **Routes** declare HTTP paths, middleware chains, and route-level rate limits. No business logic.
2. **Middleware** handles JWT verification (`req.auth`), RBAC role assertions, correlation ID injection (`X-Request-Id`), and centralized error serialization.
3. **Validators** validate `params`, `query`, and `body` via Zod schemas shared with clients where safe.
4. **Controllers** remain thin: extract validated input + `req.auth.userId`, call service methods, return standardized `{ success, data, meta }` JSON.
5. **Services** orchestrate domain rules, transactions, AI provider calls, storage operations, and audit logging.
6. **Repositories** encapsulate all Prisma queries and **mandate `userId` scoping** on private resources so cross-tenant/horizontal privilege escalation cannot occur by omission.

### 4.2 Background Jobs Architecture
Long-running or retryable work runs asynchronously outside the HTTP request-response window:
- **Document Ingestion Job:** Downloads authorized user upload from object storage → extracts text/page structure → chunks text → generates Gemini embeddings → persists `DocumentChunk` rows → updates `LearningResource.processingStatus`.
- **Notification Dispatch Job:** Fans out due study reminders, exam countdown alerts, and DPP nudges via FCM (Android), email provider, and in-app notification records.
- **Analytics Rollup Job:** Aggregates exam/DPP accuracy, study hours, and spaced-repetition retention into `PerformanceSnapshot` records.
- **Token Hygiene Job:** Purges expired refresh token families and stale OTP records.

> *Implementation Note:* Phase 3 starts with a lightweight MySQL-backed job queue table + in-process worker (or BullMQ + Redis if Redis is approved in infrastructure decisions) behind a clean `JobDispatcher` interface so worker scaling requires zero service rewrites.

---

## 5. Frontend Web Architecture (`apps/web`)

- **Stack:** React 18+, Vite, TypeScript (strict), Tailwind CSS, React Router v6+, Lucide React icons, Recharts.
- **Routing Architecture:**
  - **Public Shell:** Animated Splash (`/`) → Public Landing (`/home`), Features (`/features`), About (`/about`), Learning Categories (`/categories`), Examinations (`/exams-catalog`), Auth (`/login`, `/register`, `/forgot-password`, `/verify`).
  - **Authenticated Workspace Shell (`RequireAuth` + `RequireRole`):** Onboarding (`/onboarding`), Dashboard (`/app`), Resources & PDFs (`/app/resources`), AI Tutor (`/app/tutor`), Notes & Mind Maps (`/app/notes`), Flashcards (`/app/flashcards`), PYQ & DPP (`/app/practice`), Timed Exams (`/app/exams`), Study Planner & Revision (`/app/planner`), Analytics & Countdown (`/app/analytics`), Motivation (`/app/motivation`), Integrations & Settings (`/app/settings`).
  - **Admin Shell (`RequireRole(['ADMIN', 'SUPER_ADMIN'])`):** `/admin/*`.
- **State Separation:**
  - **Server State:** TanStack Query (or typed fetch client with automatic refresh-token retry mutex) for caching, invalidation, and optimistic updates.
  - **Client UI State:** Lightweight Context/Zustand store for theme/motion preferences, splash completion, active exam timer state, and sidebar collapse.
  - **Auth State:** Access token kept in memory; refresh token stored strictly in `HttpOnly`, `Secure`, `SameSite=Lax` cookie managed by `/api/v1/auth/*`.
- **Code Splitting & Performance:** Route-level `React.lazy` chunks so the public splash and landing experience loads with minimal bundle weight; Recharts and heavy viewers are lazy-loaded only inside authenticated analytics/study routes.

---

## 6. Android Architecture (`apps/mobile`)

- **Stack:** React Native, Expo SDK, TypeScript, Expo Router (file-based navigation), `expo-secure-store`, `expo-notifications` (FCM), `expo-document-picker` / `expo-image-picker`.
- **Navigation Architecture:**
  - **Root Gate (`app/_layout.tsx`):** Plays native animated splash (`SplashScreen` + custom animated sequence with Skip & Reduced-Motion support) while hydrating session state from `expo-secure-store`.
  - **Unauthenticated Group (`(auth)/`):** Welcome screen, Login, Register (Email / Mobile), OTP Verification, Forgot Password.
  - **Onboarding (`(onboarding)/`):** Segment selection (School / College / Competitive / Professional), Target Exams, Daily Goal.
  - **Authenticated Tab & Stack Group (`(tabs)/`):** Touch-optimized bottom tabs (`Home`, `Learn`, `Practice`, `Planner`, `Profile`) plus modal/stack screens for AI Tutor, Timed Exam Runner (distraction-free mode), Flashcard Swipe Deck, and Analytics.
- **Platform-Specific Adaptations (Never Shrunk Desktop UI):**
  - Minimum 48dp touch targets, bottom sheets for filters/actions, portrait-first layouts supporting compact phones to foldables/tablets, native back-button handling during timed exams (confirmation modal before exit).
  - **Offline Resilience:** Cache active flashcards, downloaded notes metadata, and exam countdown locally; queue flashcard reviews for sync when back online.
  - **Low-End Device Optimization:** Animation engine respects `AccessibilityInfo.isReduceMotionEnabled()` and caps splash particle count dynamically, using only native-driver/composited `opacity` and `transform` animations.

---

## 7. AI Integration Design (`services/ai/`)

```mermaid
flowchart LR
    Req["Client AI Request<br/>(Validated Payload)"] --> Guard["Quota, Auth &<br/>Policy Check"]
    Guard --> Mode{"Task Type"}
    Mode -- "RAG Q&A / Notes" --> Retrieve["Retrieve Top-K Chunks<br/>(Scoped to userId / Public Catalog)"]
    Mode -- "Quiz / Flashcards / Plan" --> Ctx["Load Syllabus, Marking<br/>& Learner Profile"]
    Retrieve --> Prompt["Prompt Builder<br/>(System Guardrails + Citations)"]
    Ctx --> Prompt
    Prompt --> Provider["AIProvider Interface<br/>(GeminiAdapter)"]
    Provider --> Parse["Zod Schema Validator<br/>(Structured JSON Output)"]
    Parse --> Persist["Persist Trace, Usage &<br/>Artifact in MySQL"]
    Persist --> Res["Typed API Response"]
```

1. **Server-Side Provider Abstraction:**
   - `AIProvider` interface exposes `generateText()`, `generateStructured<T>(schema)`, `streamChat()`, and `embedTexts()`.
   - `GeminiProvider` implements this via Google's `@google/genai` SDK on the server only. Swapping models (`gemini-2.5-flash` for low-latency tutor/flashcards vs `gemini-2.5-pro` for deep exam reasoning) happens via server config.
2. **RAG Pipeline:**
   - User-uploaded PDFs/notes (verified non-DRM/user-authorized) are extracted, chunked (e.g., 500–800 tokens with overlap), and embedded via `text-embedding-004`.
   - Retrieval filters strictly by `userId` (for personal documents) or `visibility = PUBLIC_CURATED` (for platform syllabus materials). Zero cross-user document leakage.
   - Responses include source chunk citations (`resourceId`, `pageNumber`, `snippet`).
3. **Structured AI Responses:**
   - Notes, Mind Maps (node/edge JSON tree), Flashcards (`front`, `back`, `hint`, `tags`), Generated Questions (`stem`, `options`, `correctKey`, `explanation`, `difficulty`), and Study Plans use Gemini JSON structured output validated by Zod before persistence or return.
4. **Prompt & Usage Safety:**
   - System instructions enforce academic honesty, refuse DRM bypass or copyrighted textbook piracy requests, sanitize user input delimiters, and log token consumption per user against configurable daily tier quotas.

---

## 8. Storage & Notification Architecture

### 8.1 File Storage Flow
1. Client requests upload intent (`POST /api/v1/files/upload-url`) with filename, declared MIME type, and byte size.
2. Server validates file policy (allowlist: PDF, PNG, JPG, WEBP, TXT, MD; max size limits), creates a `FileAsset` row (`status = PENDING_UPLOAD`), and returns a short-lived signed upload URL (S3/R2 or signed Cloudinary upload signature).
3. Client uploads directly to object storage (offloading binary bandwidth from Express).
4. Client calls `POST /api/v1/files/:id/confirm`; server verifies object existence, inspects magic bytes/content headers, marks `READY`, and enqueues PDF extraction/chunking if applicable.
5. Downloads always use short-lived signed read URLs scoped to authorized owners.

### 8.2 Notification Engine
- **Channels:**
  1. **In-App Notifications:** Persisted in MySQL `Notification` table; fetched via `/api/v1/notifications` with unread count badge.
  2. **Android Push (FCM):** Firebase Admin SDK sends targeted push notifications to registered `DevicePushToken`s (deep-linking via Expo Router URIs, e.g., `universalai://practice/dpp`).
  3. **Transactional Email:** Configurable adapter (`SMTP`, Resend, SES, etc.) for verification links, password reset, and weekly study digest.
  4. **Mobile OTP:** Configurable SMS provider adapter (`Twilio`, `MSG91`, etc.) behind `SmsProvider` interface — **never hardcoded** and safe to run in sandbox/mock log mode only in local development.
- **User Preferences:** Users can toggle categories (Study Reminders, Exam Countdowns, DPP Alerts, AI Insights) and quiet hours.

---

## 9. Deployment Architecture

```mermaid
flowchart TB
    Dev["GitHub Repository<br/>CI: Lint + Typecheck + Vitest + Supertest + Playwright"]
    Dev --> WebBuild["Build Web (Vite Static Bundle)"]
    Dev --> ServerBuild["Build Server Docker Image"]
    Dev --> MobileBuild["EAS Build (Android AAB / APK)"]

    WebBuild --> StaticCDN["CDN / Object Hosting (HTTPS)"]
    ServerBuild --> AppHost["Container Runtime (API + Worker Replicas)"]
    AppHost --> ManagedDB[("Managed MySQL 8<br/>Automated Backups + Read Replica")]
    AppHost --> ObjectStore[("S3-Compatible / Cloudinary")]
    MobileBuild --> PlayStore["Google Play Internal / Production Track"]
```

- **Environments:** `local` (Docker Compose for MySQL 8), `staging` (mirrors production with non-prod Gemini/FCM keys), `production` (multi-AZ MySQL 8, TLS termination, automated Prisma `migrate deploy` gated in CI/CD before traffic shift).
- **Observability:** Structured JSON logs (Pino) with `requestId` and masked PII, `/api/v1/health` (liveness) & `/api/v1/health/ready` (DB connectivity), error tracking hook, and AI token/latency metrics.
