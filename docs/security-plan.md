# Security & Authentication Plan — UNIVERSAL AI LEARNING

**Baseline:** OWASP ASVS Level 2 / OWASP API Security Top 10  
**Core Mandate:** Zero client-side secrets, strict user-level data isolation, and non-bypassable server-side validation.

---

## 1. Authentication & Session Architecture

```mermaid
sequenceDiagram
    autonumber
    participant Client as Web / Android Client
    participant API as Express /api/v1/auth
    participant DB as MySQL 8 (Prisma)
    participant Comm as Email / SMS Provider

    Client->>API: POST /auth/register/email (or /mobile)
    API->>API: Validate Zod schema + Hash password (Argon2id)
    API->>DB: Create User (PENDING verification) + Hashed OTP
    API->>Comm: Dispatch verification link / OTP
    API-->>Client: 201 Created (Verification required)

    Client->>API: POST /auth/login (identifier + password + platform)
    API->>DB: Lookup User + Verify Argon2id hash
    API->>API: Sign short-lived JWT Access Token (15m)
    API->>DB: Store SHA-256 hash of Refresh Token (familyId, 30d)
    alt Web Client
        API-->>Client: Access Token (JSON) + Refresh Token (HttpOnly, Secure, SameSite Cookie)
    else Android Client
        API-->>Client: Access Token + Refresh Token (stored in expo-secure-store)
    end

    Client->>API: POST /auth/refresh
    API->>DB: Lookup hashed Refresh Token
    alt Token already revoked (Reuse Detected!)
        API->>DB: Revoke ENTIRE token familyId + write AuditLog
        API-->>Client: 401 Unauthorized (Force re-login)
    else Valid unrevoked token
        API->>DB: Mark old token revoked + create rotated child token
        API-->>Client: New Access Token + New Refresh Token
    end
```

### Key Authentication Controls
1. **Password Hashing:** `argon2id` (memory cost ≥ 64 MiB, time cost ≥ 3) with server-side secret pepper (`BCRYPT_OR_ARGON2_PEPPER`). Plaintext passwords are never logged, cached, or stored.
2. **Access Tokens:** Short-lived JWT (`15m`), signed with `JWT_ACCESS_SECRET`, containing minimal claims (`sub`, `role`, `jti`, `iat`, `exp`). Kept in memory on Web (never `localStorage`) and memory/SecureStore on Android.
3. **Refresh Token Rotation & Reuse Detection:** Opaque high-entropy refresh tokens hashed with SHA-256 in `refresh_tokens`. Every refresh rotates the token; presenting a previously rotated token revokes the entire `familyId` immediately.
4. **Email & Mobile Verification:** Verification codes/OTP are 6-digit CSPRNG values stored only as hashes with 10-minute TTL and max 5 verification attempts before invalidation.
5. **Password Reset:** Invalidates all existing `refresh_tokens` for the user upon completion and emits an `AuditLog` + security alert email.

---

## 2. Role-Based Access Control (RBAC) & Data Isolation

| Role | Scope & Permissions |
|---|---|
| `STUDENT` | Access public catalog + own profile, onboarding, resources, AI tutor, notes, flashcards, PYQ/DPP, timed exams, planner, analytics, notifications. |
| `EDUCATOR` | Student capabilities + author/propose curated syllabus resources and practice sets (within assigned scope). |
| `MODERATOR` | Review/approve question bank items, PYQ imports, and flagged AI/user content. |
| `ADMIN` | Manage configurable exams, syllabuses, marking schemes, user statuses, and view audit logs. |
| `SUPER_ADMIN` | Full system governance, role promotion/demotion (`ADMIN`), system settings. |

### User-Level Data Isolation Rule
- Every repository method accessing private user entities **must require `userId: string` as an explicit parameter** and include `userId` in the Prisma `where` clause (e.g., `prisma.studyNote.findFirst({ where: { id, userId, deletedAt: null } })`).
- Controllers derive `userId` strictly from the verified JWT (`req.auth.userId`), **never** from `req.body.userId` or `req.query.userId`.

---

## 3. Application & Infrastructure Security Controls

| Threat Vector | Mitigation Implemented |
|---|---|
| **API Key Exposure** | `GEMINI_API_KEY`, `S3_SECRET_ACCESS_KEY`, `FIREBASE_PRIVATE_KEY`, `SMS_API_KEY`, `JWT_*`, and `OAUTH_ENCRYPTION_KEY` live exclusively in `apps/server` environment variables. CI lint rule checks `apps/web` and `apps/mobile` for forbidden env prefixes. |
| **SQL Injection** | Exclusively parameterized Prisma ORM queries; `$queryRawUnsafe` banned by ESLint rule. |
| **XSS & Prompt Injection** | Strict Zod validation, Content Security Policy (`helmet`), safe Markdown rendering (no `dangerouslySetInnerHTML` without DOMPurify sanitization), and clear system/user message boundary delimiters in Gemini prompts. |
| **CSRF** | Web refresh cookie uses `SameSite=Lax` (or `Strict`) + custom `X-Requested-With` / Origin validation on cookie-authenticated endpoints; Bearer Authorization headers protect API calls. |
| **Brute Force & Abuse** | Layered `express-rate-limit` (backed by store): strict caps on `/auth/login`, `/auth/otp/*`, `/auth/password/*`, and per-user daily AI token/request quotas. |
| **Malicious File Uploads** | Extension + MIME allowlist + magic-byte inspection (`file-type`), strict size caps (e.g., 25 MB PDFs, 5 MB images), randomized UUID object keys, non-executable `Content-Disposition: attachment` on downloads, optional AV scan hook before indexing. |
| **OAuth Token Compromise** | External OAuth tokens (`Google Drive`, `Calendar`, `Notion`) encrypted at rest using AES-256-GCM authenticated encryption with `OAUTH_ENCRYPTION_KEY` before writing to `oauth_connections`. |
| **Timed Exam Cheating / Key Leakage** | `GET /exams/templates/:id/start` strips `isCorrect` and `explanationMarkdown` from responses until after submission; exam timer expiry is enforced server-side (`submittedAt <= endsAt + graceSeconds`). |
| **DRM & Copyright Bypass** | Upload workflow requires user rights attestation (`rightsAttested: true`); backend rejects encrypted/DRM-locked PDFs and AI system prompts forbid circumventing paywalls or reproducing commercial textbooks. |
| **Observability & Audit** | Structured logging redacts `password`, `token`, `otp`, `authorization`, `cookie`, and `apiKey` fields. `audit_logs` records all auth failures, role changes, exports, and admin mutations. |
