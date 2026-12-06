# UNIVERSAL AI LEARNING — Personal Release Report

**Project:** UNIVERSAL AI LEARNING (Powered by VIDYA × VIGYAN)  
**Date:** 2026-11-30  
**Target Mode:** Login-free personal study workspace across Web (`http://localhost:5173`), Express Backend (`http://localhost:5000/api/v1`), MySQL 8 (`universal_ai_learning`), and Expo Android (`apps/mobile`)

---

## 1. Completed Features (Verified)

### Database & Backend (`apps/server`, Prisma `6.19.3`, MySQL `8.0.46`)
- **MySQL Connectivity & Schema:** Connected cleanly to `universal_ai_learning` on `localhost:3306` using [`apps/server/.env`](apps/server/.env). Verified `SELECT 1` (`1`), `SHOW TABLES` (`88` tables: `_prisma_migrations` + `87` model tables across `0001_init` and `0002_study_tracker_mysql`), `prisma validate`, and `prisma generate`.
- **Seeded Reference Data:** `5` roles and `9` configurable exams seeded via `prisma/seed.ts`.
- **Express Server & Health Endpoint:** Server starts cleanly on port `5000`. `GET /api/v1/health` returns HTTP `200` with `"status": "ok"` and `"database": { "status": "connected", "connected": true }`.
- **Loginless Device-Scoped Privacy Isolation:** Student-facing routes resolve an isolated `X-Device-Id` HMAC workspace (`dev_<hash>`) without login, registration, OTP, or email/password barriers, while keeping `/api/v1/admin/*` protected behind `requireAuth` + `requireRoles`. Cross-device reads strictly isolate data (`B_LECTURES=0` when created under Device A).
- **CORS, Rate Limiting & Error Handling:** CORS configured for `localhost`, `127.0.0.1`, `10.0.2.2`, and LAN development origins. Prisma errors (`P2002`, `P2025`, `PrismaClientInitializationError`) are mapped cleanly to structured HTTP responses without leaking database credentials or secrets.

### Web Application (`apps/web`)
- Opens directly on the **Main Study Dashboard** (`/`) with zero redirects to `/login` or `/register` and shows live `Backend & MySQL Connected` health status.
- Connected modules backed by `/api/v1` and MySQL:
  - **Import Learning Material & Document Library:** YouTube/coaching URL inspection, upload of permitted files (`.pdf`, `.txt`, `.md`, `.vtt`, `.srt`, `.docx`, images), honest `REQUIRES_AUTH` notice for private coaching portals (`pw.live`, etc.) with manual transcript/PDF fallback, authenticated `X-Device-Id` file preview/downloads (`fetchAuthorizedBlob`), and 1-click **Lecture Study Pack**.
  - **AI Study Workspace (`/ai/*`):** Verified live HTTP `200`/`201` responses from Gemini (`gemini-3-flash-preview`) for Detailed Notes, Short Notes (`VERY_SHORT`), Revision Notes (`LAST_MINUTE_REVISION`), Mind Maps, Flashcards, Practice Quizzes & Quiz Grading (`AI_QUIZ` / `AI_QUIZ_SUBMIT`), Doubt Tutor (`AI_TUTOR`), and 7-Day Weekly Test preparation (`AI_WEEKLY_TEST`).
  - **Exam Centre (`/exams/*`):** Configurable exams, Mock Tests, DPP Generator, Bookmarks, Incorrect Questions, Analytics, and Question Bank / PYQ Explorer routes.
  - **Study Tracker (`/study-tracker`) & Weekly Test (`/weekly-test`):** Daily study activity, streaks, completed lectures, mistake notebook, syllabus progress, revision schedule, and weekly test scores persist in MySQL across full backend and browser restarts, plus manual JSON export/restore.
- **Responsiveness & Browser E2E:** Playwright (`npx playwright test`) passed `2/2` across Desktop (`1440×900`), Tablet (`768×1024`), and Mobile (`390×844`) with zero page errors and verified MySQL round-trip persistence across `page.reload()`.

### Android / Expo (`apps/mobile`)
- Opens directly on `/(app)/(tabs)/home` without `(auth)` routes.
- Injects persistent encrypted `X-Device-Id` (Expo SecureStore) on all API requests and multipart uploads.
- Includes Emulator default (`http://10.0.2.2:5000/api/v1`) and an in-app **Backend & MySQL Connectivity** URL override + live `/health` tester in Settings (`apps/mobile/app/(app)/settings.tsx`) for physical Android devices on LAN.
- `npm run test:mobile` passed (`1` file, `3/3` tests) and Android Hermes JS bundle exported cleanly (`1054 modules`, `3.34 MB`).

---

## 2. Failed Features & Known Limitations

- **Pre-Populated PYQ Records (`COUNT = 0`):** `GET /api/v1/exams/questions` returns HTTP `200`, but the database currently contains `0` seeded questions (`questions` table is empty) because `prisma/seed.ts` populates configurable exams/roles/syllabus/achievements only. PYQ verification badges, source records, filtering, and authoring work cleanly once verified PYQs are imported/created.
- **`expo-doctor` Package Version Warning (`17/18` checks passed):** One check flagged `@expo/vector-icons@14.1.0` (expected `~14.0.4`) and `react-native@0.76.7` (expected `0.76.9`) against Expo SDK 52.
- **Native APK / Physical Emulator Run Not Executed:** Android TypeScript typecheck, Vitest unit tests, `expo-doctor`, and Android Hermes bundle export (`expo export --platform android`) all passed; compiling a native `.apk` with Gradle/EAS or launching an Android Emulator GUI was not executed here.
- **Optional External Channels Unconfigured:** SMTP email delivery, SMS OTP, and Firebase FCM push notifications remain unconfigured in `.env` (not needed for loginless personal study use).

---

## 3. Bugs Fixed During Audit & Finalization

1. **Prisma Schema Column Mapping (`P2022` on `/me/study-tracker`):** Added missing `@map("topic_title")` to `StudyLectureCompletion.topicTitle` in `apps/server/prisma/schema.prisma`.
2. **File Preview & Download Missing `X-Device-Id` (`404` Risk):** `ResourceDetailPage.tsx` and `ResourcesPage.tsx` still referenced `getInMemoryAccessToken()` (always `null` in loginless mode) for file previews/downloads. Replaced with `fetchAuthorizedBlob()` sending `X-Device-Id`.
3. **Web Client Auth Cleanup:** Removed dead token-refresh/login scaffolding (`inMemoryAccessToken`, `registerTokenRefreshHandler`, `/auth/*` checks) from `apps/web/src/lib/apiClient.ts`.
4. **Unified Backend Port `5000`:** Updated `.env`, `apps/server/.env`, `apps/server/.env.example`, `apps/server/src/config/env.ts`, `apps/web/vite.config.ts`, `apps/web/src/lib/apiClient.ts`, `apps/mobile/src/lib/apiClient.ts`, `apps/mobile/app/(app)/settings.tsx`, and `apps/mobile/eas.json` consistently to port `5000`.
5. **Expo Metro Config Warning:** Updated `apps/mobile/metro.config.js` to preserve Expo default `watchFolders` alongside `monorepoRoot` (fixing `expo-doctor` Metro check, improving from `16/18` to `17/18`).
6. **Mobile Weekly Test Payload & DTO Fields:** Fixed `apps/mobile/app/(app)/weekly-test.tsx` and `apps/mobile/src/lib/aiApi.ts` to send `studiedTopics` (matching `prepareWeeklyTestBodySchema`) and read `stem`, `lastScore`, `completedAt`.

---

## 4. Missing API Keys or Configuration

- **Configured & Verified Active:**
  - `DATABASE_URL` in `apps/server/.env` & `.env` (`mysql://your_mysql_user:***@localhost:3306/universal_ai_learning`)
  - `GEMINI_API_KEY` in `.env` (`gemini-3-flash-preview` verified live)
  - `PORT=5000`, `VITE_API_BASE_URL=http://localhost:5000/api/v1`, `EXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:5000/api/v1`
- **Optional (Blank by Default):**
  - `SMTP_HOST` / `SMTP_USER` / `SMTP_PASS` (only needed if sending external emails)
  - `FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY` (only needed if sending mobile push via FCM HTTP v1)
  - `STORAGE_*` / `CLOUDINARY_*` (currently using local filesystem `STORAGE_PROVIDER=local`)
- **Physical Android Phone Setup (Optional):** When testing Expo Go / APK on a physical phone over Wi-Fi, set `http://<YOUR_PC_LAN_IP>:5000/api/v1` in `Settings -> Backend & MySQL Connectivity` inside the mobile app or via `EXPO_PUBLIC_API_BASE_URL`.

---

## 5. Exact Commands to Start the Project

Run from `c:\Users\prana\OneDrive\Desktop\UNIVERSAL-AI-LEARNING`:

```powershell
# Start both Express backend (:5000) and Web frontend (:5173) together
npm run dev
```

Or run individually in separate terminals:

```powershell
# Backend API + MySQL (http://localhost:5000/api/v1)
npm run dev:server

# Web Frontend (http://localhost:5173)
npm run dev:web

# Expo Mobile Dev Server (Android Emulator / Expo Go)
npm run dev:mobile
```

Verification & database maintenance commands:

```powershell
# Apply pending Prisma migrations safely (never reset)
npm run prisma:migrate:deploy

# Run all automated checks
npm run typecheck
npm run build
npm run test:server
npm run test:mobile
npm run test:e2e
```

---

## 6. Remaining Tasks (Ranked by Priority)

1. **Priority 1 — Align Expo SDK 52 Patch Versions (Low Risk Maintenance):** Run `npx --workspace=@universal-ai-learning/mobile expo install @expo/vector-icons@~14.0.4 react-native@0.76.9` when convenient so `npx expo-doctor` reaches `18/18`.
2. **Priority 2 — Test Mobile on Emulator / Physical Android Device:** Start `npm run dev:server` + `npm run dev:mobile`, verify on Android Emulator (`10.0.2.2:5000`) or physical Android phone (LAN IP configured in mobile Settings -> **Test Health**).
3. **Priority 3 — Seed or Import Verified PYQs (Optional):** Add verified PYQs with authentic exam source records via the Question Bank / Admin review workflow if you want pre-loaded PYQs in `/exams/pyqs`.
4. **Priority 4 — Optional Notification Delivery Credentials:** Add `SMTP_*` or `FIREBASE_*` keys to `.env` only if you want email digests or remote FCM push notifications delivered outside the in-app dashboard.
