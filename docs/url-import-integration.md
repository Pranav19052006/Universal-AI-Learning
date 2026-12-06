# YouTube & Coaching Batch URL Integration — UNIVERSAL AI LEARNING (VIDYA × VIGYAN)

## Architecture & Compliance Summary

1. **YouTube Integration (`POST /api/v1/resources/detect-platform`, `POST /api/v1/resources/import-url`)**
   - Supports standard YouTube videos (`youtube.com/watch?v=`, `youtu.be/`, `live/`, `embed/`), **YouTube Shorts** (`/shorts/`), and **YouTube Playlists** (`/playlist?list=` or `list=` query params).
   - Retrieves public oEmbed metadata (title, channel, thumbnail) and public unauthenticated XML caption tracks when available on public watch pages.
   - If captions are unavailable or disabled, the backend stores `availabilityStatus: 'UNAVAILABLE'` with `transcriptText: null` (never fabricating sample transcripts) and instructs the UI to offer `.txt` / `.vtt` / `.srt` transcript or `.pdf` accessible lecture upload.
   - Optional official Data API key (`YOUTUBE_API_KEY`) is reported honestly; when unconfigured, `officialApiAvailable: false` is returned cleanly.

2. **Coaching / Batch Platforms (`COACHING_BATCH`)**
   - Detects domain/platform across known Indian & global ed-tech portals (`Physics Wallah`, `Unacademy`, `Allen`, `Aakash`, `Vedantu`, `Khan Academy`, `Coursera`, `edX`, `MIT OpenCourseWare`, `NPTEL`, etc.).
   - Enforces strict SSRF validation (blocks `localhost`, `127.0.0.1`, private LAN IPs, internal hostnames, and non-`http(s)` protocols).
   - Never circumvents authentication, paywalls, DRM streams, or CAPTCHAs, and never collects or stores plaintext third-party passwords. When a URL returns HTTP `401`/`403` or login-gate HTML, `accessState` is set to `REQUIRES_AUTH` or `RESTRICTED`, guiding the student to upload exported notes/PDFs or transcripts via `POST /api/v1/resources/:id/transcript`.

3. **Part 7 AI Workflow Connections & `ASSERTION_REASON`**
   - Imported transcripts and fallback PDFs populate `extracted_contents` (`ContentSourceMethod.YOUTUBE_TRANSCRIPT` / `URL_METADATA` / `PDF` / `TXT`), unlocking:
     - Notes: `VERY_SHORT`, `DETAILED`, `TOPIC_WISE`, `CHAPTER_WISE`, `FORMULA_SHEET`, `IMPORTANT_DEFINITIONS`, `LAST_MINUTE_REVISION`, etc.
     - Mind Maps (`POST /api/v1/ai/mind-maps/generate`)
     - Flashcards (`POST /api/v1/ai/flashcards/generate`)
     - Quizzes (`MCQ_SINGLE`, `ASSERTION_REASON`, `MIXED` — explicitly labeled `isAiGenerated: true`, never mislabeled as official verified PYQs)
     - RAG Document Q&A (`POST /api/v1/ai/doc-chat`) and Doubt Tutor (`POST /api/v1/ai/tutor/ask`)

4. **Frontend (Web + Native Android)**
   - **Web:** `ImportLearningMaterialPanel` embedded on `/dashboard` and `/resources` (`/library`), with `ResourceDetailPage` timestamped segment viewer, supplement upload, and 1-click AI launch links carrying `?resourceId=...`.
   - **Android (Expo):** `apps/mobile/app/(app)/import-material.tsx`, upgraded `resources.tsx` ("My Learning Library"), `resource-detail.tsx`, `(tabs)/home.tsx`, `(tabs)/learn.tsx`, `ai-tutor.tsx`, `ai-notes.tsx`, and `ai-quiz.tsx`.
