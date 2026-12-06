# Smart Study Planner, Revision Engine & Analytics (Part 9)

**Project:** UNIVERSAL AI LEARNING (Powered by VIDYA × VIGYAN)  
**Backend APIs:** `/api/v1/planner/*`  
**Web Screens:** `/planner`, `/planner/schedule`, `/planner/weekly`, `/planner/monthly`, `/planner/goals`, `/planner/syllabus`, `/planner/revisions`, `/planner/weak-topics`, `/planner/countdown`, `/planner/analytics`  
**Android Screens:** `/(app)/(tabs)/planner`, `/(app)/planner-goals`, `/(app)/planner-schedule`, `/(app)/planner-syllabus`, `/(app)/planner-revisions`

---

## 1. Core Architectural Safeguards

1. **Realistic Capacity-Bounded Scheduling (`StudyPlannerService`):**
   - `StudyAvailability` enforces `dailyStudyHours * 60` as a hard daily minute ceiling and skips configured `weeklyHolidays` and `unavailableDates`.
   - `StudyGoal` stores `skillTags` alongside `subjects`, `completedChapters`, `pendingChapters`, `strongSubjects`, and `weakSubjects` for direct Part 10 Professional Learning reuse.

2. **Adaptive Schedule Rebalancing With Confirmation:**
   - `POST /api/v1/planner/plans/adapt` never alters `COMPLETED` tasks and never generates duplicate tasks.
   - Calling with `confirmApply: false` returns a structured `AdaptiveRescheduleProposalDTO` (`requiresConfirmation: true`) explaining why tasks shift; calling with `confirmApply: true` commits the rebalance cleanly.

3. **Deduplicated Spaced Revision Engine (`RevisionEngineService`):**
   - Syncs from Part 7 `Flashcard` (`REVISION` / `NEW`), Part 8 `IncorrectQuestion` (`mastered: false`), and Part 8 `QuestionBookmark` via `@@unique([userId, sourceKind, sourceRefId])` so duplicate revision items cannot occur.
   - Implements SM-2 spaced repetition across 4 difficulty ratings (`AGAIN`, `DIFFICULT`, `GOOD`, `EASY`).

4. **Honest Weak-Topic Detection & Analytics:**
   - Sets an explicit sample-size confidence threshold (`LOW_DATA` when `<2` attempts/misses, `MODERATE` for 2, `HIGH` for `>=3`).
   - Analytics unify Study, Practice, Mock Exam, and Revision records directly from MySQL without fabricated statistics, fake percentiles, or guaranteed rank claims.

5. **Notification Triggers (Part 11 Prep):**
   - Emits `StudyReminder` + `Notification` (`category: REMINDER`) events for upcoming plans, missed tasks, overdue revisions, and exam countdown goals without creating a parallel notification subsystem.
