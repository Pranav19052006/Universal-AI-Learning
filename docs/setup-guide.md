# Local Setup Guide (Windows & Cross-Platform) — UNIVERSAL AI LEARNING

**Product:** UNIVERSAL AI LEARNING (`Powered by VIDYA × VIGYAN`)

---

## 1. Required Software

1. **Node.js 20+** (tested on Node v25.1.0 / npm 11.6.2)
2. **MySQL Server 8.0+** (installed locally or via Docker)
3. **Git** (`2.x+`)
4. **Android Testing (Optional for Mobile Preview):**
   - Android Studio + Android Emulator (API 33+) or **Expo Go** on an Android device.

---

## 2. Installation Commands

From the repository root (`UNIVERSAL-AI-LEARNING`):

```powershell
# 1. Install all workspace dependencies (shared, server, web, mobile)
npm install

# 2. Build the shared types package (required before server/web/mobile typechecks)
npm run build:shared

# 3. Generate Prisma Client for MySQL
npm run prisma:generate
```

---

## 3. MySQL 8 Setup & Migrations

1. Start your local **MySQL 8.0** service (e.g., via Windows `Services` -> `MySQL80`, or MySQL Workbench).
2. Create the local development database and a dedicated user (or use your local MySQL user):

```sql
CREATE DATABASE IF NOT EXISTS universal_ai_learning
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

3. Configure `.env` from `.env.example` (Section 4 below).
4. Apply Prisma migrations and run the safe development seed:

```powershell
# Apply pending migrations to your MySQL database
npm --workspace=@universal-ai-learning/server run prisma:migrate:deploy

# Or in interactive local dev (creates new migrations if schema changed)
npm run prisma:migrate:dev

# Seed initial RBAC roles, sample configurable exams, syllabus, chapter & topic
npm run prisma:seed
```

---

## 4. Environment Configuration

Copy `.env.example` to `.env` in the workspace root (the server automatically checks both `apps/server/.env` and root `.env`):

```powershell
Copy-Item .env.example .env
```

### Variables Required for Local Development Now (Part 2)
- `PORT=4000`
- `NODE_ENV=development`
- `API_PREFIX=/api/v1`
- `CORS_ORIGIN=http://localhost:5173,http://localhost:8081`
- `DATABASE_URL="mysql://YOUR_MYSQL_USER:YOUR_MYSQL_PASSWORD@localhost:3306/universal_ai_learning"`

### Variables Reserved for Upcoming Phases (Leave Empty Until Needed)
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `OAUTH_ENCRYPTION_KEY` (Phase 3 Auth)
- `GEMINI_API_KEY` (Phase 5 AI — **server-only**, never put in `apps/web` or `apps/mobile`)
- `STORAGE_*` / `CLOUDINARY_*` (Phase 4 File Storage)
- `EMAIL_*`, `SMS_*` (Phase 3 Verification & Notifications)
- `FIREBASE_*` (Phase 8 Android FCM Push)

---

## 5. Running the Applications

Run each service in a separate PowerShell terminal from the repository root:

```powershell
# Backend API (http://localhost:4000/api/v1)
npm run dev:server

# Web App (http://localhost:5173)
npm run dev:web

# Android / Expo App
npm run dev:mobile
```

### Verify Backend Health
```powershell
Invoke-RestMethod http://localhost:4000/api/v1/health | ConvertTo-Json -Depth 5
```

---

## 6. Verification & Testing Commands

```powershell
npm run typecheck
npm run build:server
npm run build:web
npm run prisma:validate
npm run test:server
```

---

## 7. Notes on External Credentials

- Live MySQL connectivity requires `.env` populated with valid MySQL 8 credentials and running `npm run prisma:migrate:deploy` + `npm run prisma:seed`.
- Live AI features require `GEMINI_API_KEY` in `.env` (server-side only).
- Push notifications require `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` in `.env`; email notifications require `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`.
