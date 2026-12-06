import { expect, test } from '@playwright/test';

const ARTIFACT_DIR =
  'C:\\Users\\prana\\.gemini\\antigravity\\brain\\f3a76d78-82bc-4928-b274-29b9c57f7390';

test.describe('UNIVERSAL AI LEARNING — Instant Loginless Access, Responsiveness & Study Tracker', () => {
  test('opens directly on Main Dashboard without login/register screens across viewports', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    // Skip intro if animated splash is visible
    const skipBtn = page.getByRole('button', { name: /skip intro/i });
    if (await skipBtn.isVisible().catch(() => false)) {
      await skipBtn.click();
    }

    // Must open directly on Dashboard with zero login/register/sign-out controls
    await expect(page).toHaveURL(/\/$/);
    await expect(
      page.getByRole('heading', { name: /welcome,/i }),
    ).toBeVisible();
    await expect(page.getByText(/backend & mysql connected/i)).toHaveCount(0);
    await expect(page.getByTestId('tutor-connection-status')).toHaveCount(0);
    await expect(page.getByText(/\bOnline\s*\(\d+(?:\.\d+)?ms\)/i)).toHaveCount(0);
    await expect(page.getByRole('link', { name: /^login$/i })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /register/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /sign out/i })).toHaveCount(0);

    await expect(page.locator('header')).toBeVisible();
    await expect(page.locator('main')).toBeVisible();

    await page.screenshot({
      path: `${ARTIFACT_DIR}\\desktop-hero.png`,
      fullPage: false,
    });

    // Zero horizontal overflow on Desktop (1440x900)
    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(desktopOverflow).toBe(false);

    // Overview page renders brand identity
    await page.goto('/overview');
    await expect(
      page.getByRole('main').getByRole('heading', { name: 'UNIVERSAL AI LEARNING', level: 1 }),
    ).toBeVisible();

    await page.screenshot({
      path: `${ARTIFACT_DIR}\\desktop-landing.png`,
      fullPage: false,
    });

    // Tablet (768x1024) responsiveness
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/');
    const tabletOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(tabletOverflow).toBe(false);

    // Mobile (390x844) responsiveness on Dashboard & Overview mobile navigation drawer
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);

    await page.screenshot({
      path: `${ARTIFACT_DIR}\\mobile-hero.png`,
      fullPage: false,
    });

    await page.goto('/overview');
    const menuBtn = page.locator('button[aria-controls="mobile-primary-menu"]');
    await expect(menuBtn).toBeVisible();
    await expect(menuBtn).toHaveAttribute('aria-expanded', 'false');
    await menuBtn.click();
    await expect(menuBtn).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#mobile-primary-menu')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#mobile-primary-menu')).toBeHidden();

    await page.screenshot({
      path: `${ARTIFACT_DIR}\\mobile-landing.png`,
      fullPage: false,
    });

    expect(pageErrors).toEqual([]);
  });

  test('allows direct access to all student modules without login and persists Local Study Tracker', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      sessionStorage.setItem('ual_splash_seen', '1');
    });

    for (const route of [
      '/',
      '/dashboard',
      '/features',
      '/learning',
      '/examinations',
      '/professional-learning',
      '/about',
      '/privacy-policy',
      '/terms',
      '/profile',
      '/resources',
      '/library',
      '/integrations',
      '/integrations/pw',
      '/study-tracker',
      '/weekly-test',
      '/ai',
      '/ai/tutor',
      '/ai/notes',
      '/ai/document-chat',
      '/exams',
      '/exams/questions',
      '/exams/pyqs',
      '/exams/dpp',
      '/exams/mock-tests',
      '/exams/analytics',
      '/planner',
      '/planner/schedule',
      '/planner/weekly',
      '/planner/monthly',
      '/planner/goals',
      '/planner/syllabus',
      '/planner/revisions',
      '/planner/weak-topics',
      '/planner/countdown',
      '/planner/analytics',
      '/notifications',
      '/motivation',
      '/support',
    ]) {
      await page.goto(route);
      await expect(page).not.toHaveURL(/\/login/);
      await expect(page).not.toHaveURL(/\/register/);
    }

    // Verify Study Tracker persists real activity to MySQL & reloads from backend API
    await page.goto('/study-tracker');
    await expect(
      page.getByRole('heading', { name: /^study tracker$/i, level: 1 }),
    ).toBeVisible();
    await page.getByPlaceholder(/topic studied/i).fill('Rotational Dynamics Lecture 1');
    await page.getByRole('button', { name: /save study log/i }).click();
    await expect(page.getByText(/saved study activity/i)).toBeVisible();
    await expect(page.getByText('Rotational Dynamics Lecture 1')).toBeVisible();
    await page.reload();
    await expect(page.getByText('Rotational Dynamics Lecture 1')).toBeVisible();
  });

  test('renders upgraded Dashboard analytics, Download History, Mind Maps & Quiz Generator UI', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      sessionStorage.setItem('ual_splash_seen', '1');
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/dashboard');
    await expect(page.getByText(/chapter completion/i)).toBeVisible();
    await expect(page.getByRole('heading', { name: /test history & score trends/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /document download history/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /saved notes/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /saved mind maps/i })).toBeVisible();

    await page.goto('/ai/quizzes');
    await expect(page.getByText(/ai-generated practice & expected questions/i)).toBeVisible();
    await expect(page.getByRole('link', { name: /open verified official pyqs/i })).toBeVisible();
    await expect(page.locator('select option[value="MCQ_MULTI"]')).toHaveCount(1);
    await expect(page.getByPlaceholder('Physics')).toBeVisible();

    await page.goto('/ai/mind-maps');
    await expect(
      page.getByRole('heading', { name: /interactive mind map generator/i }),
    ).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('renders Smart Lecture Study Timer beside player, enforces max duration, restores across refresh/reopen, and fits Desktop & Mobile', async ({
    page,
    context,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const testDeviceId = `e2e_smart_lecture_timer_${Date.now()}_web`;
    await page.addInitScript((devId) => {
      sessionStorage.setItem('ual_splash_seen', '1');
      localStorage.setItem('ual_device_workspace_id_v1', devId);
    }, testDeviceId);

    // 1. Create a direct MP4 lecture resource via backend API and seed a 90m unfinished session (20m watched -> 70m left)
    const createRes = await page.request.post('http://localhost:5000/api/v1/resources/external', {
      headers: {
        'X-Device-Id': testDeviceId,
        'X-Requested-With': 'XMLHttpRequest',
      },
      data: {
        title: 'E2E 90-Min Rotational Dynamics Lecture',
        url: 'https://cdn.example.edu/rotational-dynamics-90m.mp4',
        resourceType: 'WEBSITE_LINK',
      },
    });
    expect([200, 201]).toContain(createRes.status());
    const resourceJson = (await createRes.json()) as { data: { id: string } };
    const resourceId = resourceJson.data.id;

    // Seed 90m lecture with 30m timer, paused after 20m watched (remaining lecture = 70m, remaining timer = 10m)
    const startRes = await page.request.post(
      `http://localhost:5000/api/v1/resources/${resourceId}/study-timer`,
      {
        headers: {
          'X-Device-Id': testDeviceId,
          'X-Requested-With': 'XMLHttpRequest',
        },
        data: {
          totalDurationSeconds: 5400, // 01:30:00
          startPositionSeconds: 0,
          selectedTimerSeconds: 1800, // 00:30:00
        },
      },
    );
    expect(startRes.status()).toBe(201);
    const startJson = (await startRes.json()) as {
      data: { activeSession: { id: string } };
    };
    const sessionId = startJson.data.activeSession.id;

    await page.request.patch(
      `http://localhost:5000/api/v1/resources/${resourceId}/study-timer/${sessionId}`,
      {
        headers: {
          'X-Device-Id': testDeviceId,
          'X-Requested-With': 'XMLHttpRequest',
        },
        data: {
          lastPositionSeconds: 1200, // 20m watched -> 70m left
          remainingTimerSeconds: 600, // 10m timer remaining
          actualStudySeconds: 1200,
          status: 'PAUSED',
        },
      },
    );

    // 2. Desktop layout check (1440x900)
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/resources/${resourceId}`);
    await expect(page.locator('video, a:has-text("Open Externally")').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Study Timer' })).toBeVisible();
    await expect(page.getByTestId('lecture-total-duration')).toHaveText('01:30:00');
    await expect(page.getByTestId('lecture-watched-duration')).toHaveText('00:20:00');
    await expect(page.getByTestId('lecture-remaining-duration')).toHaveText('01:10:00');
    await expect(page.getByTestId('study-timer-countdown')).toHaveText('00:10:00');

    // Validation: entering 75 minutes when 70m remaining must trigger rejection alert
    const customInput = page.getByLabel(/custom duration \(minutes\)/i);
    await customInput.fill('75');
    await expect(page.getByRole('alert')).toContainText(/exceeds remaining lecture duration/i);

    // Entering 0 minutes must also be rejected cleanly
    await customInput.fill('0');
    await expect(page.getByRole('alert')).toContainText(/greater than zero/i);

    // Valid preset (e.g. 60 min <= 70 min remaining) is enabled and clears validation error
    const btn60 = page.getByRole('button', { name: '60 min' });
    await expect(btn60).toBeEnabled();
    await btn60.click();
    await expect(page.getByTestId('study-timer-countdown')).toHaveText('01:00:00');

    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(desktopOverflow).toBe(false);

    // 3. Refresh & Close/Reopen checks (restores updated 60m selection & watched position from MySQL)
    await page.reload();
    await expect(page.getByTestId('lecture-total-duration')).toHaveText('01:30:00');
    await expect(page.getByTestId('lecture-watched-duration')).toHaveText('00:20:00');
    await expect(page.getByTestId('study-timer-countdown')).toHaveText('01:00:00');

    const newTab = await context.newPage();
    await newTab.setViewportSize({ width: 390, height: 844 });
    await newTab.addInitScript((devId) => {
      sessionStorage.setItem('ual_splash_seen', '1');
      localStorage.setItem('ual_device_workspace_id_v1', devId);
    }, testDeviceId);
    await newTab.goto(`/resources/${resourceId}`);
    await expect(newTab.getByRole('heading', { name: 'Study Timer' })).toBeVisible();
    await expect(newTab.getByTestId('study-timer-countdown')).toHaveText('01:00:00');

    // Mobile overflow check (390x844)
    const mobileOverflow = await newTab.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);
    await newTab.close();

    // Cleanup synthetic E2E resource
    await page.request.delete(`http://localhost:5000/api/v1/resources/${resourceId}`, {
      headers: {
        'X-Device-Id': testDeviceId,
        'X-Requested-With': 'XMLHttpRequest',
      },
    });

    expect(pageErrors).toEqual([]);
  });

  test('displays official VIDYA × VIGYAN AI Tutor welcome message and working quick-start actions on Desktop & Mobile', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      sessionStorage.setItem('ual_splash_seen', '1');
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/ai/tutor');

    const welcomeCard = page.getByRole('article', {
      name: /vidya × vigyan ai tutor welcome message/i,
    });
    await expect(welcomeCard).toBeVisible();
    await expect(welcomeCard).toContainText(
      'Hello! I am VIDYA × VIGYAN AI Tutor, your personal learning companion at UNIVERSAL AI LEARNING.',
    );
    await expect(welcomeCard).toContainText('1. Understanding Your Goal');
    await expect(welcomeCard).toContainText('2. How I Help You Learn');
    await expect(welcomeCard).toContainText('3. Example: NEET Preparation');
    await expect(welcomeCard).toContainText('4. How We Will Learn');
    await expect(welcomeCard).toContainText("5. Let's Start Learning!");
    await expect(welcomeCard).toContainText('Think. Build. Innovate.');
    await expect(welcomeCard).toContainText('A Step Towards Viksit Bharat.');

    // Logo badge & zero standalone "VIDYA AI Tutor"
    await expect(
      welcomeCard.getByAltText('VIDYA × VIGYAN official logo'),
    ).toBeVisible();
    const pageText = await page.locator('main').innerText();
    expect(pageText).not.toMatch(/\bVIDYA AI Tutor\b/);

    // Quick-start action: Explain a Topic focuses & populates prompt input
    await page.getByRole('button', { name: /explain a topic/i }).click();
    const promptInput = page.getByPlaceholder(/ask a doubt/i);
    await expect(promptInput).toHaveValue("Explain Newton's Second Law.");
    await expect(promptInput).toBeFocused();

    // Quick-start route navigation checks
    for (const [label, expectedUrl] of [
      ['Generate Notes', /\/ai\/notes/],
      ['Create a Mind Map', /\/ai\/mind-maps/],
      ['Practise Questions', /\/ai\/quizzes/],
      ['Generate a Test', /\/exams\/mock-tests/],
      ['Make a Study Plan', /\/planner/],
    ] as const) {
      await page.goto('/ai/tutor');
      await page.getByRole('link', { name: label }).click();
      await expect(page).toHaveURL(expectedUrl);
    }

    // Mobile layout responsiveness check
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/ai/tutor');
    await expect(
      page.getByRole('article', { name: /vidya × vigyan ai tutor welcome message/i }),
    ).toBeVisible();
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);

    expect(pageErrors).toEqual([]);
  });

  test('AI Hub & Settings render clean student workflows without technical telemetry while preserving Admin AI restriction', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      sessionStorage.setItem('ual_splash_seen', '1');
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/ai');

    await expect(page.getByRole('heading', { name: /ai learning engine/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /open ai doubt tutor/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /open ai notes generator/i })).toBeVisible();

    const aiHubText = await page.locator('main').innerText();
    expect(aiHubText).not.toMatch(/API Ready/i);
    expect(aiHubText).not.toMatch(/openrouter\/free/i);
    expect(aiHubText).not.toMatch(/\d+\/\d+\s+today/i);
    expect(aiHubText).not.toMatch(/Input Tokens|Output Tokens|Requests Made/i);

    await page.goto('/ai/tutor');
    await expect(page.getByText('Quota-Resilient Pipeline')).toHaveCount(0);
    await expect(page.getByText(/Ollama/i)).toHaveCount(0);

    await page.goto('/settings');
    const settingsText = await page.locator('main').innerText();
    expect(settingsText).not.toMatch(/Input Tokens|Output Tokens|Requests Made|Estimated API Cost/i);

    await page.goto('/admin/ai-settings');
    await expect(page.getByRole('heading', { name: /access restricted/i })).toBeVisible();

    // Mobile layout check
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/ai');
    await expect(page.getByRole('link', { name: /open ai doubt tutor/i })).toBeVisible();
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);
    expect(pageErrors).toEqual([]);
  });

  test('renders VIDYA × VIGYAN Sidebar, Bilingual HI/EN Switch, Countdown Config, Daily Motivation, Lecture Hub, Study Prep & Analytics across Desktop/Mobile', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.addInitScript(() => {
      sessionStorage.setItem('ual_splash_seen', '1');
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/dashboard');

    // Verify Left Sidebar 9 links + sticky fixed positioning + Top Header + Search Bar + HI/EN Toggle
    const sidebar = page.getByLabel('Primary student sidebar');
    await expect(sidebar).toBeVisible();
    await expect(sidebar).toHaveCSS('position', 'sticky');
    for (const label of [
      'Home',
      'Lecture',
      'Notes & Exam Preparation',
      'AI Doubt Tutor',
      'My Tests',
      'Revision Planner',
      'My Progress',
      'Profile',
      'Settings',
    ]) {
      await expect(sidebar.getByRole('link', { name: label })).toBeVisible();
    }

    await expect(page.getByLabel('Global workspace search')).toBeVisible();
    await expect(
      page.getByRole('region', { name: /exam countdown card/i }),
    ).toBeVisible();
    await expect(
      page.getByRole('region', { name: /daily ai motivation card/i }),
    ).toBeVisible();
    await expect(
      page.getByRole('region', { name: /lecture learning section/i }),
    ).toBeVisible();
    await expect(
      page.getByRole('region', { name: /notes and exam preparation section/i }),
    ).toBeVisible();

    // Configure dynamic Target Exam Countdown (+10 days from today)
    const countdownCard = page.getByRole('region', { name: /exam countdown card/i });
    const futureDate = new Date(Date.now() + 10 * 86400_000)
      .toISOString()
      .slice(0, 10);
    await countdownCard.getByRole('button', { name: /configure exam/i }).click();
    await countdownCard
      .getByPlaceholder(/neet ug 2027/i)
      .fill('NEET UG 2027 Verification');
    await countdownCard.locator('form input[type="date"]').fill(futureDate);
    await countdownCard.getByRole('button', { name: /save countdown/i }).click();
    await expect(
      countdownCard.getByRole('heading', { name: 'NEET UG 2027 Verification' }),
    ).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('countdown-days-remaining')).toHaveText(/^\d+$/, {
      timeout: 10_000,
    });
    const daysText = await page.getByTestId('countdown-days-remaining').innerText();
    expect(Number(daysText)).toBeGreaterThanOrEqual(9);

    // Daily Motivation: HI/EN toggle, Refresh non-repeating, Save Quote
    const motivation = page.getByRole('region', {
      name: /daily ai motivation card/i,
    });
    await expect(motivation.locator('blockquote p')).toBeVisible({
      timeout: 15_000,
    });
    const quoteTextBefore = await motivation.locator('blockquote p').innerText();
    await motivation.getByRole('button', { name: 'हिन्दी' }).click();
    await motivation.getByRole('button', { name: 'EN' }).click();
    await motivation.getByRole('button', { name: /refresh/i }).click();
    await expect(motivation.locator('blockquote p')).not.toHaveText(
      quoteTextBefore,
      { timeout: 15_000 },
    );
    await motivation.getByRole('button', { name: /save quote/i }).click();
    await expect(motivation.getByText('Saved Quotes (1)')).toBeVisible();

    // Verify Row 2 (Lecture Card + Smart Study Timer + 6 shortcuts, Notes & Exam Prep 4x5 tiles)
    const lectureCard = page.getByRole('region', { name: /lecture learning section/i });
    await expect(lectureCard.getByTestId('dashboard-timer-clock')).toBeVisible();
    await lectureCard.getByRole('button', { name: /^start$/i }).click();
    await page.waitForTimeout(1150);
    await lectureCard.getByRole('button', { name: /^pause$/i }).click();
    const pausedClock = await lectureCard.getByTestId('dashboard-timer-clock').innerText();
    expect(pausedClock).not.toBe('00:30:00');
    await lectureCard.getByRole('button', { name: /^reset$/i }).click();
    await expect(lectureCard.getByTestId('dashboard-timer-clock')).toHaveText('00:30:00');
    for (const shortcut of [
      'My Batches',
      'YouTube Lectures',
      'Recent Lectures',
      'Subject-wise',
      'Chapter-wise',
      'AI Doubt Assistant',
    ]) {
      await expect(lectureCard.getByRole('link', { name: shortcut })).toBeVisible();
    }

    const prepCard = page.getByRole('region', {
      name: /notes and exam preparation section/i,
    });
    for (const tile of [
      'Upload PDF',
      'Upload PPT/PPTX',
      'Upload DOCX',
      'Upload Images',
      'Paste Content/URL',
      'Detailed Notes',
      'Short Notes',
      'Revision Notes',
      'Last-Minute Notes',
      'Formula Sheets',
      'Mind Maps',
      'Flashcards',
      'Weekly Recap',
      'Monthly Recap',
      'PYQs',
      'DPPs',
      'Expected Questions',
      'Generate Tests',
      'PDF Export',
      'PPT Export',
    ]) {
      await expect(prepCard.getByRole('link', { name: tile, exact: true })).toBeVisible();
    }

    // Verify Row 3 (AI Doubt Tutor inline widget + Study Analytics Recharts & Insights)
    const tutorCard = page.getByRole('region', { name: /ai doubt tutor section/i });
    await expect(tutorCard).toBeVisible();
    await expect(tutorCard.getByTestId('tutor-connection-status')).toHaveCount(0);
    await expect(tutorCard.getByText(/\bOnline\s*\(\d+(?:\.\d+)?ms\)/i)).toHaveCount(0);
    await expect(
      tutorCard.getByPlaceholder(/ask your doubt from your lecture, notes or any topic/i),
    ).toBeVisible();
    await expect(tutorCard.getByRole('button', { name: /ask ai/i })).toBeVisible();

    const analyticsCard = page.getByRole('region', { name: /study analytics overview/i });
    await expect(analyticsCard).toBeVisible();
    await expect(analyticsCard.getByText(/weekly study hours chart/i)).toBeVisible();
    await expect(analyticsCard.getByText('Weak Topics', { exact: true })).toBeVisible();
    await expect(analyticsCard.getByText('Upcoming Revisions', { exact: true })).toBeVisible();

    // Bilingual Header Switch to Hindi & back to English
    await page.getByLabel('Switch language between English and Hindi').click();
    await expect(sidebar.getByRole('link', { name: /होम/i })).toBeVisible();
    await page.getByLabel('Switch language between English and Hindi').click();
    await expect(sidebar.getByRole('link', { name: 'Home' })).toBeVisible();

    await page.screenshot({
      path: `${ARTIFACT_DIR}\\redesign-desktop-dashboard.png`,
      fullPage: false,
    });

    // Tablet responsiveness (768x1024) + collapsible drawer toggle
    await page.setViewportSize({ width: 768, height: 1024 });
    await expect(page.getByLabel('Open navigation menu')).toBeVisible();
    const tabletOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(tabletOverflow).toBe(false);
    await page.screenshot({
      path: `${ARTIFACT_DIR}\\redesign-tablet-dashboard.png`,
      fullPage: false,
    });

    await page.setViewportSize({ width: 1440, height: 900 });

    // Dedicated Lecture Dashboard, Notes & Exam Prep Hub, My Progress, Profile & Settings
    await sidebar.getByRole('link', { name: 'Lecture' }).click();
    await expect(page).toHaveURL(/\/lectures/);
    await page.screenshot({
      path: `${ARTIFACT_DIR}\\redesign-lectures-hub.png`,
      fullPage: false,
    });

    await sidebar.getByRole('link', { name: 'Notes & Exam Preparation' }).click();
    await expect(page).toHaveURL(/\/study-prep/);
    await page.screenshot({
      path: `${ARTIFACT_DIR}\\redesign-study-prep.png`,
      fullPage: false,
    });

    await sidebar.getByRole('link', { name: 'AI Doubt Tutor' }).click();
    await expect(page).toHaveURL(/\/ai\/tutor/);
    await expect(page.getByLabel('Tutor response language')).toBeVisible();
    await expect(page.getByText('Upload Image')).toBeVisible();

    await sidebar.getByRole('link', { name: 'My Progress' }).click();
    await expect(page).toHaveURL(/\/progress/);
    await expect(page.getByText('Weekly Study Hours', { exact: true })).toBeVisible();
    await expect(page.getByText('Daily Study Streak')).toBeVisible();
    await expect(page.getByText('Completed Chapters')).toBeVisible();
    await expect(page.getByText('Pending Chapters', { exact: true })).toBeVisible();

    await sidebar.getByRole('link', { name: 'Profile' }).click();
    await expect(page).toHaveURL(/\/profile/);
    await expect(page.getByText('Target Examination Date')).toBeVisible();

    await sidebar.getByRole('link', { name: 'Settings' }).click();
    await expect(page).toHaveURL(/\/settings/);
    await expect(page.getByRole('heading', { name: /interface language/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /notification preferences/i })).toBeVisible();
    await expect(page.getByTestId('provider-card-gemini')).toHaveCount(0);
    await expect(page.getByTestId('provider-card-groq')).toHaveCount(0);
    await expect(page.getByTestId('provider-card-openrouter')).toHaveCount(0);

    // Mobile responsiveness + screenshot
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/dashboard');
    await expect(page.getByLabel('Open navigation menu')).toBeVisible();
    await expect(page.getByLabel('Mobile quick navigation')).toBeVisible();
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);
    await page.screenshot({
      path: `${ARTIFACT_DIR}\\redesign-mobile-dashboard.png`,
      fullPage: false,
    });

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('verifies official VIDYA × VIGYAN logo, favicon, proportions and brand text across splash, entry, dashboard and mobile', async ({
    page,
    request,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const verifyVisibleLogos = async (scopeSelector?: string) => {
      const locator = scopeSelector
        ? page.locator(`${scopeSelector} img[alt="VIDYA × VIGYAN official logo"]`)
        : page.locator('img[alt="VIDYA × VIGYAN official logo"]');
      const count = await locator.count();
      expect(count).toBeGreaterThan(0);

      let checkedVisible = 0;
      for (let i = 0; i < count; i += 1) {
        const img = locator.nth(i);
        if (!(await img.isVisible())) continue;
        checkedVisible += 1;
        const metrics = await img.evaluate((el: HTMLImageElement) => {
          const rect = el.getBoundingClientRect();
          return {
            complete: el.complete,
            naturalWidth: el.naturalWidth,
            naturalHeight: el.naturalHeight,
            width: rect.width,
            height: rect.height,
            src: el.getAttribute('src'),
          };
        });
        expect(metrics.complete).toBe(true);
        expect(metrics.naturalWidth).toBeGreaterThan(0);
        expect(metrics.naturalHeight).toBeGreaterThan(0);
        expect(metrics.src).toBe('/vidya-vigyan-logo.jpg');
        expect(Math.abs(metrics.width - metrics.height)).toBeLessThanOrEqual(2);
      }
      expect(checkedVisible).toBeGreaterThan(0);
    };

    // 1. Verify favicon & Splash Overlay on fresh session (/overview without ual_splash_seen)
    await page.setViewportSize({ width: 1440, height: 900 });
    const iconRes = await request.get('/vidya-vigyan-logo.jpg');
    expect(iconRes.status()).toBe(200);

    await page.goto('/overview');

    const iconHref = await page
      .locator('link[rel="icon"]')
      .getAttribute('href');
    expect(iconHref).toBe('/vidya-vigyan-logo.jpg');

    const splashDialog = page.locator(
      '[role="dialog"][aria-label="UNIVERSAL AI LEARNING animated introduction"]',
    );
    await expect(splashDialog).toBeVisible();
    await page.waitForFunction(() => {
      const dialog = document.querySelector(
        '[role="dialog"][aria-label="UNIVERSAL AI LEARNING animated introduction"]',
      );
      if (!dialog) return false;
      const img = dialog.querySelector(
        'img[alt="VIDYA × VIGYAN official logo"]',
      );
      const sub = Array.from(dialog.querySelectorAll('p')).find((p) =>
        p.textContent?.includes('Powered by Universal AI Learning'),
      );
      if (!img || !sub) return false;
      const logoWrapper = img.parentElement?.parentElement;
      return (
        logoWrapper &&
        parseFloat(getComputedStyle(logoWrapper).opacity) >= 0.9 &&
        parseFloat(getComputedStyle(sub).opacity) >= 0.9
      );
    });
    await expect(splashDialog.getByText('VIDYA × VIGYAN')).toBeVisible();
    await expect(
      splashDialog.getByText('Powered by Universal AI Learning'),
    ).toBeVisible();
    await verifyVisibleLogos('[role="dialog"]');
    await page.screenshot({
      path: `${ARTIFACT_DIR}\\logo-splash-desktop.png`,
      fullPage: false,
    });

    const skipBtn = page.getByRole('button', { name: /skip intro/i });
    if (await skipBtn.isVisible().catch(() => false)) {
      await skipBtn.click();
    }

    // 2. Overview page (navbar, hero badge, footer)
    await expect(
      page.getByRole('main').getByText('VIDYA × VIGYAN', { exact: true }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole('main').getByText('Powered by Universal AI Learning').first(),
    ).toBeVisible();
    await verifyVisibleLogos();
    await page.screenshot({
      path: `${ARTIFACT_DIR}\\logo-overview-desktop.png`,
      fullPage: false,
    });

    // 3. Workspace Onboarding entry page
    await page.goto('/onboarding');
    await expect(page.getByText('VIDYA × VIGYAN').first()).toBeVisible();
    await expect(
      page.getByText('Powered by Universal AI Learning').first(),
    ).toBeVisible();
    await verifyVisibleLogos();
    await page.screenshot({
      path: `${ARTIFACT_DIR}\\logo-onboarding-desktop.png`,
      fullPage: false,
    });

    // 4. Main Dashboard Desktop (header + sidebar)
    await page.goto('/dashboard');
    await expect(page.locator('header').getByText('VIDYA × VIGYAN')).toBeVisible();
    await expect(
      page.locator('header').getByText('Powered by Universal AI Learning'),
    ).toBeVisible();
    await expect(page.locator('aside').getByText('VIDYA × VIGYAN')).toBeVisible();
    await verifyVisibleLogos();
    await page.screenshot({
      path: `${ARTIFACT_DIR}\\logo-dashboard-desktop.png`,
      fullPage: false,
    });

    // 5. Main Dashboard Mobile (390x844) + Mobile Drawer
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/dashboard');
    await expect(page.locator('header').getByText('VIDYA × VIGYAN')).toBeVisible();
    await verifyVisibleLogos('header');
    await page.getByLabel('Open navigation menu').click();
    const drawer = page.locator('aside[aria-label="Mobile navigation drawer"]');
    await expect(drawer).toBeVisible();
    await verifyVisibleLogos('aside[aria-label="Mobile navigation drawer"]');
    await page.screenshot({
      path: `${ARTIFACT_DIR}\\logo-dashboard-mobile.png`,
      fullPage: false,
    });

    expect(pageErrors).toEqual([]);
  });

  test('renders My PW Batches inside Lecture Dashboard with Synchronized Player, Estimated Smart Timer, Learning Tools, and Mobile Fit', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const pwDeviceId = `e2e_pw_lecture_${Date.now()}_web`;
    await page.addInitScript((devId) => {
      sessionStorage.setItem('ual_splash_seen', '1');
      localStorage.setItem('ual_device_workspace_id_v1', devId);
    }, pwDeviceId);

    // 1. Desktop (1440x900) on /lectures -> My PW Batches visible alongside YouTube tab
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/lectures');

    const pwSection = page.locator('section[aria-label="My PW Batches"]');
    await expect(pwSection).toBeVisible();
    await expect(page.getByRole('button', { name: 'YouTube' })).toBeVisible();

    // 2. Add a PW Batch inline without PW credentials
    await pwSection.getByRole('button', { name: /add pw batch/i }).click();
    await pwSection.getByPlaceholder(/lakshya neet 2026/i).fill('Yakeen NEET PW Batch');
    await pwSection
      .getByPlaceholder(/https:\/\/www\.pw\.live\/study\/batches/i)
      .fill('https://www.pw.live/study/batches/yakeen-neet-2026');
    await pwSection.getByRole('button', { name: /save pw batch/i }).click();

    await expect(pwSection.getByText(/added pw batch/i)).toBeVisible({
      timeout: 15_000,
    });

    // 3. Add individual PW lecture URL with teacher & 90m duration and open in workspace
    await pwSection
      .getByPlaceholder(/electrostatics lecture 01/i)
      .fill('Gravitation One Shot PW');
    await pwSection
      .getByPlaceholder(/lecture-01/i)
      .fill('https://www.pw.live/study/batches/yakeen-neet-2026/gravitation-lec-1');
    await pwSection.getByPlaceholder(/mr sir/i).fill('MR Sir');
    await pwSection.getByRole('button', { name: /add & open in lecture player/i }).click();

    // 4. Verify PW Lecture Classroom & Study Timer (zero technical/DRM clutter)
    await expect(page.getByText('PW Batch Lecture', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText('Teacher: MR Sir', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: /Open PW Lecture/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Open Split Window/i })).toBeVisible();
    await expect(page.getByText('Telemetry Unavailable')).toHaveCount(0);
    await expect(page.getByText('Estimated Progress')).toHaveCount(0);
    await expect(page.getByTestId('lecture-total-duration')).toHaveText('01:30:00');

    // Enforce max duration rule (95m > 90m rejected cleanly)
    const customInput = page.getByLabel(/custom duration \(minutes\)/i);
    await customInput.fill('95');
    await expect(page.getByRole('alert')).toContainText(
      /exceeds remaining lecture duration/i,
    );
    await page.getByRole('button', { name: '30 min' }).click();
    await expect(page.getByTestId('study-timer-countdown')).toHaveText('00:30:00');

    // Start & Pause Estimated Smart Study Timer cleanly
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Pause', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Resume', exact: true })).toBeVisible();

    // Learning Tools strip visible
    await expect(page.getByRole('link', { name: 'Detailed Notes' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Short Notes' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Revision Notes' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Mind Maps' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Flashcards' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Practice Qs' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'DPPs' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Chapter Test' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ask AI Doubts' })).toBeVisible();

    await page.screenshot({
      path: `${ARTIFACT_DIR}\\pw-batch-lecture-desktop.png`,
      fullPage: false,
    });

    // 5. Mobile responsiveness (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);
    await page.screenshot({
      path: `${ARTIFACT_DIR}\\pw-batch-lecture-mobile.png`,
      fullPage: false,
    });

    // Cleanup E2E batch so test data is not left behind
    const batchList = await page.request.get(
      'http://localhost:5000/api/v1/integrations/pw/batches',
      {
        headers: { 'X-Device-Id': pwDeviceId },
      },
    );
    const listJson = (await batchList.json()) as { data?: Array<{ id: string }> };
    for (const b of listJson.data ?? []) {
      await page.request.delete(
        `http://localhost:5000/api/v1/integrations/pw/batches/${b.id}`,
        {
          headers: {
            'X-Device-Id': pwDeviceId,
            'X-Requested-With': 'XMLHttpRequest',
          },
        },
      );
    }

    expect(pageErrors).toEqual([]);
  });

  test('Lecture-to-Notes automatic subtitle-unavailable fallback works on Desktop and Android viewports', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    const l2nDeviceId = `dev_e2e_l2n_${Date.now()}`;

    await page.addInitScript((devId) => {
      sessionStorage.setItem('ual_splash_seen', '1');
      localStorage.setItem('ual_device_workspace_id_v1', devId);
    }, l2nDeviceId);

    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/lectures');
    await expect(
      page.getByRole('heading', { name: 'Import Lecture Material' }),
    ).toBeVisible();

    // Open standalone fallback / upload-audio-video-record panel
    await page
      .getByRole('button', { name: /Upload Audio \/ Video \/ Record/i })
      .click();
    const fallbackPanel = page.getByTestId('subtitle-fallback-panel');
    await expect(fallbackPanel).toBeVisible();
    await expect(
      fallbackPanel.getByRole('tab', { name: /Upload Audio \(MP3\/WAV\/M4A\)/i }),
    ).toBeVisible();
    await expect(
      fallbackPanel.getByRole('tab', { name: /Upload Video \(MP4\/WebM\)/i }),
    ).toBeVisible();
    await expect(
      fallbackPanel.getByRole('tab', { name: /Record Audio/i }),
    ).toBeVisible();
    await expect(
      fallbackPanel.getByRole('tab', { name: /Paste Transcript \/ PDF/i }),
    ).toBeVisible();
    await expect(page.getByLabel('Spoken Lecture Language')).toBeVisible();
    await expect(page.getByLabel('Speech-to-Text Provider')).toBeVisible();

    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(desktopOverflow).toBe(false);

    // Test Android device dimensions (412x915, touch/mobile width)
    await page.setViewportSize({ width: 412, height: 915 });
    await fallbackPanel.getByRole('tab', { name: /Record Audio/i }).click();
    await expect(
      fallbackPanel.getByRole('button', { name: /Start Recording/i }),
    ).toBeVisible();
    await fallbackPanel.getByRole('tab', { name: /Paste Transcript \/ PDF/i }).click();
    await expect(
      fallbackPanel.getByRole('button', { name: /Save Transcript/i }),
    ).toBeVisible();

    const androidOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(androidOverflow).toBe(false);
    expect(pageErrors).toEqual([]);
    await context.close();
  });

  test('Premium In-App Lecture Classroom supports PW Batch / YouTube switching, YouTube IFrame controls, Daily Study Timer, 5-tab Workspace, Transcript Search/Copy, and Android Mobile Fit', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const devId = `e2e_classroom_${Date.now()}`;
    await page.addInitScript((id) => {
      sessionStorage.setItem('ual_splash_seen', '1');
      localStorage.setItem('ual_device_workspace_id_v1', id);
    }, devId);

    // 1. Desktop (1440x900)
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/lectures');

    // Prominent PW Batch & YouTube source switcher
    const switcher = page.getByRole('group', { name: 'Lecture Source Switcher' });
    await expect(switcher.getByRole('button', { name: 'PW Batch' })).toBeVisible();
    await expect(switcher.getByRole('button', { name: 'YouTube' })).toBeVisible();

    // Switch to YouTube mode & load an embeddable lecture URL inside classroom
    await switcher.getByRole('button', { name: 'YouTube' }).click();
    const ytInput = page.getByLabel('YouTube lecture URL');
    await expect(ytInput).toBeVisible();
    await ytInput.fill('https://www.youtube.com/watch?v=ZK3O402wf1c');
    await page.getByRole('button', { name: /load youtube/i }).click();

    // Verify YouTube Embed Player + Controls (Play/Pause, Volume, Speed, Fullscreen) without overlay bloat
    await expect(page.getByTestId('player-header-duration')).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText('Telemetry Unavailable')).toHaveCount(0);
    await expect(page.getByLabel('Video volume')).toBeVisible();
    const speedSelect = page.getByLabel('Playback speed');
    await expect(speedSelect).toBeVisible();
    await speedSelect.selectOption('1.5');
    await expect(speedSelect).toHaveValue('1.5');
    await expect(
      page.getByRole('button', { name: /toggle fullscreen player/i }),
    ).toBeVisible();

    // Verify Study Timer Panel: HH:MM:SS, Start/Reset, Daily Study Time, Last Saved Position
    const timerAside = page.locator('aside[aria-label="Smart Lecture Study Timer"]');
    await expect(timerAside.getByTestId('study-timer-countdown')).toBeVisible();
    await expect(timerAside.getByTestId('daily-study-time')).toBeVisible();
    await expect(timerAside.getByRole('button', { name: 'Start', exact: true })).toBeVisible();
    await expect(timerAside.getByRole('button', { name: 'Reset', exact: true })).toBeVisible();

    // Verify 5 Clean Interactive Workspace Tabs underneath player
    const workspaceTabs = page.getByRole('tablist', { name: 'Lecture study tools' });
    await expect(workspaceTabs.getByRole('tab', { name: /^Notes/i })).toBeVisible();
    await expect(workspaceTabs.getByRole('tab', { name: /AI Doubt Solver/i })).toBeVisible();
    await expect(workspaceTabs.getByRole('tab', { name: /Mind Map/i })).toBeVisible();
    await expect(workspaceTabs.getByRole('tab', { name: /Quiz/i })).toBeVisible();
    await expect(workspaceTabs.getByRole('tab', { name: /Transcript/i })).toBeVisible();

    // E. Transcript Tab -> Paste transcript fallback, live keyword Search & Copy Text
    await workspaceTabs.getByRole('tab', { name: /Transcript/i }).click();
    const pasteBox = page.getByPlaceholder(/paste existing lecture transcript/i);
    if (await pasteBox.isVisible().catch(() => false)) {
      await pasteBox.fill(
        '[00:10] Newton second law states F = ma and impulse equals change in momentum for rigid systems.',
      );
      await page.getByRole('button', { name: /save pasted transcript/i }).click();
    } else {
      await page.getByRole('button', { name: /upload media \/ record \/ paste/i }).click();
      await page
        .getByPlaceholder(/paste existing lecture transcript/i)
        .fill(
          '[00:10] Newton second law states F = ma and impulse equals change in momentum for rigid systems.',
        );
      await page.getByRole('button', { name: /save pasted transcript/i }).click();
    }
    await expect(page.getByText(/Newton second law states F = ma/i)).toBeVisible({
      timeout: 15_000,
    });

    await page
      .getByPlaceholder(/search transcript keywords/i)
      .fill('Newton');
    await expect(page.getByText('1 matches')).toBeVisible();
    await expect(page.getByRole('button', { name: /copy text/i })).toBeEnabled();

    // A. Notes Tab -> Formats + Download PDF button
    await workspaceTabs.getByRole('tab', { name: /^Notes/i }).click();
    await expect(page.getByRole('button', { name: 'Detailed Notes' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Short Notes' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Extract Formulas' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Generate Notes' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Download PDF' })).toBeVisible();

    // B. AI Doubt Solver Tab -> Prompt, Language, Upload Image
    await workspaceTabs.getByRole('tab', { name: /AI Doubt Solver/i }).click();
    await expect(page.getByLabel('Doubt solver language')).toBeVisible();
    await expect(page.getByText(/Upload Image/i)).toBeVisible();

    // C. Mind Map Tab
    await workspaceTabs.getByRole('tab', { name: /Mind Map/i }).click();
    await expect(page.getByRole('button', { name: /Generate Mind Map/i })).toBeVisible();

    // D. Quiz Tab
    await workspaceTabs.getByRole('tab', { name: /Quiz/i }).click();
    await expect(page.getByRole('button', { name: /^Generate Quiz$/i })).toBeVisible();

    await page.screenshot({
      path: `${ARTIFACT_DIR}\\lecture-classroom-desktop.png`,
      fullPage: false,
    });

    // Tablet Viewport (768x1024) responsiveness & zero horizontal overflow
    await page.setViewportSize({ width: 768, height: 1024 });
    const tabletOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(tabletOverflow).toBe(false);
    await page.screenshot({
      path: `${ARTIFACT_DIR}\\lecture-classroom-tablet.png`,
      fullPage: false,
    });

    // Switch seamlessly back to PW Batch tab inside the same Classroom
    await switcher.getByRole('button', { name: 'PW Batch' }).click();
    await expect(page.locator('section[aria-label="My PW Batches"]')).toBeVisible();

    // 2. Android Viewport (412x915) responsiveness & zero horizontal overflow
    await page.setViewportSize({ width: 412, height: 915 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);
    await page.screenshot({
      path: `${ARTIFACT_DIR}\\lecture-classroom-android.png`,
      fullPage: false,
    });

    // Cleanup created lecture resource
    const resList = await page.request.get(
      'http://localhost:5000/api/v1/resources?limit=20',
      { headers: { 'X-Device-Id': devId } },
    );
    const resJson = (await resList.json()) as { data?: Array<{ id: string }> };
    for (const r of resJson.data ?? []) {
      await page.request.delete(
        `http://localhost:5000/api/v1/resources/${r.id}`,
        {
          headers: {
            'X-Device-Id': devId,
            'X-Requested-With': 'XMLHttpRequest',
          },
        },
      );
    }

    expect(pageErrors).toEqual([]);
  });

  test('enforces Student-Friendly Content Standard (no SQL table names, selection guard on chrome, zero raw formatting leaks)', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      sessionStorage.setItem('ual_splash_seen', '1');
    });

    await page.setViewportSize({ width: 1280, height: 800 });

    // Study Tracker must NOT expose internal SQL table names
    await page.goto('/study-tracker');
    await expect(
      page.getByRole('heading', { name: /^study tracker$/i, level: 1 }),
    ).toBeVisible();
    const trackerText = await page.locator('main').innerText();
    expect(trackerText).not.toContain('study_sessions');
    expect(trackerText).not.toContain('student_streaks');
    expect(trackerText).not.toContain('study_mistake_notes');

    // Interactive chrome buttons must have user-select: none to prevent accidental blue selection
    const firstBtn = page.locator('main button').first();
    await expect(firstBtn).toBeVisible();
    const btnUserSelect = await firstBtn.evaluate(
      (el) => getComputedStyle(el).userSelect,
    );
    expect(btnUserSelect).toBe('none');

    // Core AI, exam, dashboard, lecture, settings, and notification routes render without raw LaTeX/HTML/Markdown leaks or technical diagnostics
    for (const route of [
      '/',
      '/dashboard',
      '/lectures',
      '/settings',
      '/profile',
      '/ai/tutor',
      '/ai/notes',
      '/ai/flashcards',
      '/ai/quizzes',
      '/ai/mind-maps',
      '/ai/document-chat',
      '/ai/revision',
      '/exams/questions',
      '/notifications',
    ]) {
      await page.goto(route);
      await page.waitForLoadState('networkidle').catch(() => {});
      const bodyText = await page.locator('main').innerText();
      expect(bodyText).not.toMatch(/\\(?:frac|ce|sqrt)\{/);
      expect(bodyText).not.toContain('<think>');
      expect(bodyText).not.toMatch(/&(?:amp|lt|gt|nbsp);/);
      expect(bodyText).not.toMatch(/Backend & MySQL Connected/i);
      expect(bodyText).not.toMatch(/\bOnline\s*\(\d+(?:\.\d+)?ms\)/i);
      expect(bodyText).not.toMatch(/\bAPI Ready\b/i);
      expect(bodyText).not.toMatch(/Quota-Resilient Pipeline/i);
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(hasOverflow).toBe(false);
    }

    expect(pageErrors).toEqual([]);
  });
});
