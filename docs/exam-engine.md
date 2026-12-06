# Examination Preparation Engine (Part 8)

**Project:** UNIVERSAL AI LEARNING (Powered by VIDYA × VIGYAN)  
**Platforms:** Web (`apps/web/src/pages/exams/*`) + Native Android (`apps/mobile/app/(app)/exam-*.tsx`)  
**Backend:** Modular Express REST APIs under `/api/v1/exams/*` + MySQL 8 / Prisma ORM

---

## 1. Core Architecture & Design Guarantees

1. **Configurable Examinations (`exam_subjects`, `exam_sections`, `exams`):**
   - No single examination's marking scheme is hardcoded. Exams store syllabus version, instructions, duration, total marks, and section-wise positive/negative marking rules.
   - When a `TestAttempt` starts, `MockTestService.startAttempt` snapshots the active exam/section marking scheme into `test_attempts.config_snapshot_json`. Later administrative updates never retroactively alter historical results.

2. **Strict PYQ Verification Separation (`questions`, `question_sources`, `question_verifications`):**
   - Every question explicitly carries `verificationStatus` (`VERIFIED_PYQ`, `UNVERIFIED_IMPORTED`, `AI_GENERATED`).
   - Backend Zod validation and `QuestionBankService.createQuestion` strictly reject any question with `isAiGenerated: true` attempting to set `isPyq: true` or `VERIFIED_PYQ`.

3. **Daily Practice Papers (`daily_practice_sets`, `daily_practice_questions`):**
   - Supports `DAILY`, `CHAPTER_WISE`, `MIXED_TOPIC`, `WEAK_TOPIC`, and `REVISION` sets drawn from the Question Bank or generated server-side via Gemini AI (`aiProvider.generateStructured`) and tagged `AI_GENERATED`.
   - Missed DPP items automatically record into `incorrect_questions`.

4. **Timed CBT Mock Engine & Auto-Evaluation (`mock_tests`, `mock_test_sections`, `test_attempts`, `test_responses`, `test_results`):**
   - Server sets authoritative `endsAt` when an attempt starts. Fetching an expired attempt or saving a response after `endsAt` triggers `AUTO_SUBMITTED` evaluation cleanly.
   - Objective types (`MCQ_SINGLE`, `MCQ_MULTI`, `NUMERICAL`, `TRUE_FALSE`, `FILL_BLANK`) evaluate deterministically with configured positive/negative marks.
   - Subjective types (`DESCRIPTIVE`, `CODING`, `SUBJECTIVE`) use AI-assisted rubric grading (when configured) or deterministic keyword rubric scoring, **always flagging `isAiEstimated: true`** and `hasAiEstimatedSubjective: true` so scores are never misrepresented as official human grading.

5. **Bookmarks, Mistake Bank & Analytics (`question_collections`, `question_bookmarks`, `incorrect_questions`):**
   - Strictly `userId`-isolated collections, notes, and mistake tracking prepare clean data for Part 9 (Smart Study Planner, Revision & Advanced Analytics).
   - Analytics (`GET /api/v1/exams/analytics`) calculates scores, accuracy, average time/question, subject/chapter/topic breakdowns, and strong/weak topics solely from recorded student attempts—never fabricating comparative ranks or percentiles without sufficient cohort data.
