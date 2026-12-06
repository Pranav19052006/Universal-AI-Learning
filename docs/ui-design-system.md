# UI Design System & Cross-Platform Brand Specification — UNIVERSAL AI LEARNING

**Product Title:** UNIVERSAL AI LEARNING  
**Brand Attribution:** POWERED BY VIDYA × VIGYAN  
**Shared Token Location (Phase 2):** `packages/shared/src/tokens/`

---

## 1. Brand Color System

| Token Name | Hex | Role & Usage |
|---|---|---|
| `brand.navyPrimary` | `#071B45` | **Primary Royal Navy Blue** — Main canvas, splash background, primary dark surfaces |
| `brand.navySecondary` | `#102C5C` | **Secondary Navy** — Elevated cards, navigation bars, glass panels, modal surfaces |
| `brand.electricBlue` | `#3B82F6` | **Electric Blue** — Primary CTAs, active indicators, focus rings, progress accents, subtle glow |
| `brand.white` | `#FFFFFF` | **Pure White** — Primary headings, key body text on dark navy, high-contrast icons |
| `brand.lightBlue` | `#C5D7FF` | **Light Blue** — Secondary copy, labels, subtle borders, metadata, attribution text |

### Extended Semantic & Surface Tokens (Derived for Accessibility & Data Viz)
- `surface.elevated`: `#15366E` (hover/active card border highlight)
- `surface.glass`: `rgba(16, 44, 92, 0.72)` with subtle `rgba(197, 215, 255, 0.16)` 1px border
- `glow.electric`: `rgba(59, 130, 246, 0.35)`
- `status.success`: `#10B981` | `status.warning`: `#F59E0B` | `status.danger`: `#EF4444` | `status.info`: `#38BDF8`
- **Contrast Rule:** All body text (`#FFFFFF` / `#C5D7FF`) on `#071B45` and `#102C5C` exceeds WCAG 2.1 AA contrast ratios (`> 10:1` for `#FFFFFF` on `#071B45`, `> 9:1` for `#C5D7FF` on `#071B45`).

---

## 2. Typography, Spacing & Elevation

- **Web Font Stack:** `'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, sans-serif` (display/headings), `'Inter'` (UI/body), `'JetBrains Mono'` (timers, formulas, exam IDs).
- **Android Font Stack:** System `Roboto` / bundled `PlusJakartaSans` weights via `expo-font` with tabular numerals (`fontVariant: ['tabular-nums']`) for countdowns and timed exams.
- **Spacing Scale:** `4px` base grid (`4, 8, 12, 16, 20, 24, 32, 40, 48, 64`).
- **Radii:** `sm: 8px`, `md: 12px`, `lg: 16px`, `xl: 24px`, `pill: 9999px`.

---

## 3. Animated Splash Screen Specification (Web & Android)

### Deterministic 7-Step Sequence (~3.2s total, skippable anytime)
1. **0ms – 300ms:** Royal Navy Blue (`#071B45`) full-bleed background fades in smoothly.
2. **250ms – 900ms:** Subtle animated ambient particles and radial/sine light waves (`#3B82F6` at low opacity) activate using GPU-composited transforms only.
3. **700ms – 1300ms:** **`UNIVERSAL AI LEARNING`** typography reveals with crisp vertical rise + fade.
4. **1250ms – 1650ms:** **`POWERED BY`** micro-label fades in (`#C5D7FF`, wide letter spacing).
5. **1550ms – 2250ms:** **Replaceable Circular Logo Placeholder** for the official **`VIDYA × VIGYAN`** emblem scales/fades into view inside a precision-ringed circular frame (`1px` `#C5D7FF/30` + soft `#3B82F6` halo).
6. **2150ms – 2750ms:** Brand attribution & title emit a subtle electric-blue ambient glow pulse (`#3B82F6`).
7. **2800ms – 3200ms:** Smooth cross-fade transition to the target route:
   - **Web:** Public Landing Page (`/home`), or directly to `/app` if session already active & user skipped.
   - **Android:** Unauthenticated → `(auth)/welcome` or `(auth)/login`; Authenticated → `(tabs)/home` dashboard.

### Replaceable Circular Logo Placeholder Contract
- **Rule:** Never invent, draw, or permanently hardcode an unofficial emblem as the final logo.
- **Asset Slot:**
  - Web: `apps/web/src/assets/brand/vidya-vigyan-logo.png` (or `.svg`) consumed exclusively by `<BrandLogoPlaceholder />`.
  - Android: `apps/mobile/assets/brand/vidya-vigyan-logo.png` consumed exclusively by `<BrandLogoPlaceholder />`.
- Until the official asset is supplied, `<BrandLogoPlaceholder />` renders a clean circular dashed/glowing frame displaying `"VIDYA × VIGYAN"` placeholder label and size guide (`1:1 Circular`), swappable in one file drop.

### Performance & Accessibility Guardrails
- **Skip Control:** Accessible `"Skip intro"` button visible from `t = 400ms` (`aria-label` on Web, `accessibilityRole="button"` on Android).
- **Reduced Motion:** Detects `prefers-reduced-motion: reduce` (Web) and `AccessibilityInfo.isReduceMotionEnabled()` (Android); disables particle drift & wave motion and displays a calm 800ms static fade-in before transitioning.
- **Low-End Android Safeguard:** Caps particle nodes (e.g., `<= 14` lightweight dots) and avoids heavy blur filters/re-layouts, animating only `opacity` and `translate/scale` with `useNativeDriver: true`.

---

## 4. Cross-Platform Navigation & Layout Architecture

### 4.1 Web Navigation (`apps/web`)
- **Responsive Breakpoints:** Mobile (`< 640px`), Tablet (`640px–1023px`), Laptop (`1024px–1279px`), Desktop (`>= 1280px`).
- **Public Header Navigation:** Logo + `Home`, `Features`, `About`, `Learning Categories`, `Examinations`, plus right-aligned `Login` & `Register` CTA buttons (collapses into an accessible slide-over drawer on mobile/tablet browsers).
- **Authenticated Workspace:** Left collapsible sidebar (expanded on desktop/laptop, drawer on tablet/mobile) + top utility bar (global search, exam countdown pill, notification bell, profile menu).
- **Gating:** Public visitors can browse `Home`, `Features`, `About`, `Learning Categories`, and `Examinations` overview; clicking any personalized action (`Start AI Tutor`, `Take Timed Exam`, `My Study Plan`) routes to `/login` with `?redirect=` return path.

### 4.2 Android Navigation (`apps/mobile`)
- **Portrait-First Touch Architecture (Never Shrunk Desktop Web):**
  - Unauthenticated flow: Splash → Welcome / Value Carousel → Login / Register (Email or Mobile) → OTP Verification.
  - Authenticated Bottom Tab Bar (5 primary destinations, `>= 48dp` touch targets):
    1. `Home` (Dashboard, active countdown, streak, quick resume)
    2. `Learn` (Resources, PDFs, AI Tutor, Notes, Mind Maps, Flashcards)
    3. `Practice` (DPP, PYQs, Timed Mock Exams)
    4. `Planner` (Adaptive Study Plan, Revisions, Analytics)
    5. `Profile` (Account, Integrations, Notifications, Settings)

---

## 5. Authentication UI Architecture (Shared Behavior)

Both platforms implement consistent, backend-ready auth views without storing passwords or faking auth:
1. **Register:** Segmented toggle between **Email Registration** and **Mobile Number Registration** (country code picker + phone validation), password strength indicator, and **Password Visibility Toggle**.
2. **Login:** Unified identifier input (email or mobile), password field with visibility toggle, "Remember session" note (backed by secure refresh token), and **Forgot Password** link.
3. **Verification Screen:** 6-digit OTP input (auto-focus advance + resend cooldown timer) for email/mobile verification.
4. **Forgot & Reset Password:** Two-step request → verify OTP/token → set new password flow.
5. **Role-Based Route Guards:** Protected wrappers verify session state & user role before rendering personalized or admin screens.
