# AI Learning Engine Architecture (Part 7)

**Project:** UNIVERSAL AI LEARNING (Powered by VIDYA × VIGYAN)  
**Provider:** Server-side Google Gemini API (`GEMINI_API_KEY`)  
**Default Model:** `gemini-2.5-flash` (`GEMINI_DEFAULT_MODEL`)  
**Reasoning Model:** `gemini-2.5-pro` (`GEMINI_REASONING_MODEL`)

---

## 1. Security & Provider Abstraction

- `apps/server/src/services/ai/aiProvider.ts` implements `AIProvider` and `GeminiAIProvider`.
- All Gemini HTTP requests execute strictly on the Node.js backend via `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` with `x-goog-api-key`.
- No API keys or provider credentials ever appear in `apps/web` or `apps/mobile`.
- **Honest Unconfigured Behavior:** When `GEMINI_API_KEY` is absent, `GET /api/v1/ai/status` reports `configured: false` and AI generation endpoints fail fast with HTTP `503` (`AI_NOT_CONFIGURED`) without fabricating outputs.
- **Rate & Quota Protection:** Routes apply `aiRateLimiter` (60 requests / 15 min per IP) and per-user daily quota validation against `ai_usage_logs` (`AI_DAILY_REQUEST_LIMIT`, default 100/day, returning `429 RATE_LIMITED`).

---

## 2. Modular Backend Services (`apps/server/src/services/ai/`)

1. **`retrievalService.ts` (RAG Indexing & Retrieval):**
   - Consumes Part 6 `extractedContentService.getResourceContent(userId, resourceId)`.
   - Splits page text into overlapping ~1,100-character chunks (160-char overlap), extracts normalized keywords, and persists rows in `document_chunks`.
   - Scores and returns top-K relevant chunks across 1–5 ownership-verified resources, avoiding sending entire large documents to Gemini.

2. **`aiTutorService.ts` (AI Doubt Tutor):**
   - Multi-turn `ai_conversations` (`kind = TUTOR`) & `ai_messages`.
   - Supports learner levels (`BEGINNER`, `INTERMEDIATE`, `ADVANCED`, `EXAM_FOCUSED`), categories (`SCHOOL`, `COLLEGE`, `COMPETITIVE`, `PROFESSIONAL`), explanation styles (`SIMPLE`, `EXAM_FOCUSED`, `PRACTICAL`, `COMPARISON`, `STEP_BY_STEP`), and follow-up actions (`SIMPLER`, `EXAMPLE`, `ANALOGY`, `MATH_STEPS`, `CODE_EXPLAIN`).
   - Uses `GEMINI_REASONING_MODEL` automatically for mathematical derivations and code walkthroughs.

3. **`notesGeneratorService.ts` (AI Notes Generator):**
   - Generates structured JSON sections validated via Zod across 10 formats (`VERY_SHORT`, `DETAILED`, `CHAPTER_WISE`, `TOPIC_WISE`, `LAST_MINUTE_REVISION`, `IMPORTANT_DEFINITIONS`, `FORMULA_SHEET`, `KEY_CONCEPTS`, `IMPORTANT_DATES_FACTS`, `STEP_BY_STEP`).
   - Supports inline editing, single-section regeneration (`POST /ai/notes/:id/regenerate-section`), Markdown export, and Web PDF export via `jspdf`.

4. **`mindMapService.ts` (Interactive Mind Maps):**
   - Generates nested `MindMapNode` trees (`ROOT`, `SUBTOPIC`, `CONCEPT`, `DEFINITION`, `FORMULA`, `EXAMPLE`).
   - Supports targeted single-branch regeneration (`POST /ai/mind-maps/:id/regenerate-branch`) preserving sibling nodes.

5. **`flashcardService.ts` (AI Flashcards & SM-2):**
   - Generates decks with difficulty, topic tags, explanations, and source references.
   - Implements SM-2 spaced-repetition scheduling (`computeSm2Schedule`) on `PATCH /ai/flashcards/:id/mastery` (`KNOWN`, `REVISION`, `NEW`).

6. **`quizGeneratorService.ts` (AI Practice Quizzes — Part 8 Ready):**
   - Generates multi-format quizzes (`MCQ_SINGLE`, `TRUE_FALSE`, `FILL_BLANK`, `SHORT_ANSWER`, `DESCRIPTIVE`, `NUMERICAL`, `CODING`, `MIXED`).
   - Every generated quiz and question carries `isAiGenerated: true` so it is clearly distinguished from verified PYQs.
   - Submission grades answers, stores outcomes, and pushes missed topics into `revision_items` (`WEAK_TOPIC`).

7. **`documentChatService.ts` (Document Q&A RAG):**
   - Retrieves top-K chunks across 1–5 selected resources owned by the authenticated user.
   - Enforces verified citations (`resourceId`, `resourceTitle`, `pageNumber`, `snippet`) and honestly sets `insufficientSource: true` when extracted content is missing or insufficient.

8. **`revisionAssistantService.ts` (Personalized Revision Assistant):**
   - Combines `REVISION`-marked flashcards and incorrect quiz questions with optional resource context to build prioritized `revision_items` (`DUE`, `REVIEWED`, `MASTERED`).
