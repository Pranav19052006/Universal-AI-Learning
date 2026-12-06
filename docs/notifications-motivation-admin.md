# Notifications, Motivation, Achievements, Support & Administration (Part 11)

**Project:** UNIVERSAL AI LEARNING (Powered by VIDYA × VIGYAN)  
**Backend Routes:** `/api/v1/notifications`, `/api/v1/reminders`, `/api/v1/achievements`, `/api/v1/support`, `/api/v1/admin`  

---

## 1. Notification Channels & Provider Configuration

1. **In-App Notifications:** Persisted in `notifications` with read/unread tracking, category filters, and deep links.
2. **Push Notifications (Firebase Cloud Messaging HTTP v1):**
   - Uses Google OAuth2 service account JWT signed with `FIREBASE_PRIVATE_KEY` (`RS256`) and sent to `https://fcm.googleapis.com/v1/projects/{FIREBASE_PROJECT_ID}/messages:send`.
   - Required server environment variables (never exposed to Web or Android builds):
     - `FIREBASE_PROJECT_ID`
     - `FIREBASE_CLIENT_EMAIL`
     - `FIREBASE_PRIVATE_KEY`
   - When missing, `/api/v1/notifications/push-status` reports `firebaseConfigured: false` and deliveries log `NOT_CONFIGURED` transparently.
   - Invalid/unregistered FCM device tokens are deactivated automatically.
3. **Email Notifications (`nodemailer`):**
   - Templates supported: `STUDY_REMINDER`, `REVISION_REMINDER`, `EXAM_ALERT`, `WEEKLY_REPORT`, `SECURITY_ALERT`, `GENERAL_NOTIFICATION` (alongside Part 3 verification and reset templates).
   - Configured via `SMTP_HOST` / `EMAIL_HOST`, `SMTP_PORT` / `EMAIL_PORT`, `SMTP_USER` / `EMAIL_USER`, `SMTP_PASS` / `EMAIL_PASS`, `EMAIL_FROM`.

---

## 2. Smart Reminder Engine & Quiet Hours

- Evaluates `quietHoursStart`–`quietHoursEnd` (including overnight ranges) in the student's IANA `timezone`.
- Prevents duplicate reminders per trigger window via `NotificationDelivery.dedupeKey` unique keys.
- Bridges Part 9 `study_reminders` into the unified `reminders` & `notifications` pipeline without duplicating reminder storage.
- Runs in a periodic 5-minute background loop in `server.ts` (disabled during automated tests) and can be invoked on demand via `POST /api/v1/reminders/process`.

---

## 3. Motivation, Genuine Achievements & Streaks

- Streaks calculate local calendar day keys in the student's IANA timezone (`Intl.DateTimeFormat('en-CA')`), preventing duplicate counts on timezone travel and resetting cleanly after missed days while preserving `longestStreak`.
- Achievements (`achievements`, `user_achievements`, `student_points`) unlock exclusively from verified database records (`StudySession`, `SyllabusProgress`, `TestAttempt`, `RevisionAttempt`, `TestResponse`, `StudentStreak`, `LearningGoal`) and block duplicate point awards.

---

## 4. Protected Administration, Moderation & Support

- All `/api/v1/admin/*` endpoints require `ADMIN` or `SUPER_ADMIN` roles (`requireRoles`), rejecting student tokens with `403 FORBIDDEN`.
- Student deactivation/activation and broadcast notifications require explicit `confirmAction: true` confirmation and record immutable entries in `admin_activity_logs`.
- PYQ verification refuses `VERIFIED_PYQ` status unless explicit `sourceName`, `examinationName`, and `pyqYear` metadata are provided.
- Support tickets isolate student ownership and strip `isInternalNote: true` admin notes from student API responses.
