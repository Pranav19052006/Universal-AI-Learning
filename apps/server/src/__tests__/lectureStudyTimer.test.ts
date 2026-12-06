import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { prisma } from '../config/database';
import {
  advanceActiveTimerTick,
  applyLectureSeek,
  applyVideoEnded,
  applyVideoPaused,
  applyVideoResumed,
  buildPresetOptions,
  formatDurationHMS,
  getRemainingLectureSeconds,
  validateTimerSelectionSeconds,
  type LectureTimerRuntimeState,
} from '../../../web/src/lib/lectureTimerEngine';

describe('Smart Lecture-Linked Study Timer — 12-Case Checklist (Engine + Backend MySQL API)', () => {
  const createdResourceIds: string[] = [];

  afterAll(async () => {
    if (createdResourceIds.length > 0) {
      await prisma.learningResource
        .deleteMany({ where: { id: { in: createdResourceIds } } })
        .catch(() => {});
    }
  });

  // Cases 1-9: Pure Drift-Free Playback Synchronization State Machine & Validation
  it('handles 90m lecture presets, validation against 70m remaining, zero/negative rejections', () => {
    const total90m = 90 * 60; // 5400s
    const watched20m = 20 * 60; // 1200s
    const rem70m = getRemainingLectureSeconds(total90m, watched20m);
    expect(rem70m).toBe(70 * 60);
    expect(formatDurationHMS(rem70m)).toBe('01:10:00');

    // Case 1 & 2: 90m lecture with 30m and 90m (Full Remaining) from 00:00
    const presetsAtStart = buildPresetOptions(total90m);
    expect(presetsAtStart.every((p) => !p.disabled)).toBe(true);
    expect(presetsAtStart.find((p) => p.key === '30m')?.seconds).toBe(1800);
    expect(presetsAtStart.find((p) => p.key === 'FULL')?.seconds).toBe(5400);

    expect(validateTimerSelectionSeconds(30 * 60, total90m).valid).toBe(true);
    expect(validateTimerSelectionSeconds(90 * 60, total90m).valid).toBe(true);

    // Case 3: When 20m watched (70m remaining), 75m and 90m must be rejected, 60m & 70m allowed
    expect(validateTimerSelectionSeconds(60 * 60, rem70m).valid).toBe(true);
    expect(validateTimerSelectionSeconds(70 * 60, rem70m).valid).toBe(true);
    expect(validateTimerSelectionSeconds(75 * 60, rem70m).valid).toBe(false);
    expect(validateTimerSelectionSeconds(90 * 60, rem70m).valid).toBe(false);
    expect(validateTimerSelectionSeconds(0, rem70m).valid).toBe(false);
    expect(validateTimerSelectionSeconds(-300, rem70m).valid).toBe(false);
  });

  it('synchronizes pause, resume, timer expiry before lecture ends, and lecture ending first', () => {
    const initial: LectureTimerRuntimeState = {
      status: 'RUNNING',
      totalDurationSeconds: 5400, // 90m
      lastPositionSeconds: 0,
      selectedTimerSeconds: 1800, // 30m
      remainingTimerSeconds: 1800,
      actualStudySeconds: 0,
      isVideoPlaying: true,
      lectureCompleted: false,
      feedbackMessage: null,
      sessionCompleteBanner: null,
    };

    // Active tick advances 600s
    let step = advanceActiveTimerTick(initial, 600);
    expect(step.state.remainingTimerSeconds).toBe(1200);
    expect(step.state.actualStudySeconds).toBe(600);

    // Case 4: Video paused -> timer pauses, paused ticks do NOT decrement or count as study time
    step = applyVideoPaused(step.state);
    expect(step.state.status).toBe('PAUSED');
    expect(step.state.isVideoPlaying).toBe(false);
    const duringPause = advanceActiveTimerTick(step.state, 300);
    expect(duringPause.state.remainingTimerSeconds).toBe(1200);
    expect(duringPause.state.actualStudySeconds).toBe(600);

    // Case 5: Video resumed -> timer resumes cleanly
    step = applyVideoResumed(duringPause.state);
    expect(step.state.status).toBe('RUNNING');
    expect(step.state.isVideoPlaying).toBe(true);

    // Case 6: Timer expires before lecture ends -> auto-pause video + completion message
    const expired = advanceActiveTimerTick(step.state, 1200);
    expect(expired.state.remainingTimerSeconds).toBe(0);
    expect(expired.state.actualStudySeconds).toBe(1800);
    expect(expired.state.status).toBe('EXPIRED');
    expect(expired.shouldPauseVideo).toBe(true);
    expect(expired.state.sessionCompleteBanner).toBe('Your study session is complete!');

    // Case 7: Lecture finishes before timer expires -> stop timer & mark lecture completed
    const longTimer: LectureTimerRuntimeState = {
      ...initial,
      lastPositionSeconds: 5000,
      selectedTimerSeconds: 1800,
      remainingTimerSeconds: 1400,
      actualStudySeconds: 400,
    };
    const ended = applyVideoEnded(longTimer);
    expect(ended.state.status).toBe('COMPLETED');
    expect(ended.state.lectureCompleted).toBe(true);
    expect(ended.state.isVideoPlaying).toBe(false);
  });

  it('clamps timer on forward seek when remaining lecture < timer, and never extends on backward seek', () => {
    const running: LectureTimerRuntimeState = {
      status: 'RUNNING',
      totalDurationSeconds: 5400, // 90m
      lastPositionSeconds: 1200, // 20m watched -> 70m left
      selectedTimerSeconds: 3600, // 60m timer
      remainingTimerSeconds: 3600,
      actualStudySeconds: 300,
      isVideoPlaying: true,
      lectureCompleted: false,
      feedbackMessage: null,
      sessionCompleteBanner: null,
    };

    // Case 8: Seek forward to 75m (15m = 900s left < 3600s timer) -> clamp timer to 900s
    const soughtFwd = applyLectureSeek(running, 4500);
    expect(soughtFwd.clampedBySeek).toBe(true);
    expect(soughtFwd.state.lastPositionSeconds).toBe(4500);
    expect(soughtFwd.state.remainingTimerSeconds).toBe(900);

    // Case 9: Seek backward to 30m (60m left) -> updates remaining lecture duration, does NOT extend timer
    const soughtBack = applyLectureSeek(soughtFwd.state, 1800);
    expect(soughtBack.state.lastPositionSeconds).toBe(1800);
    expect(getRemainingLectureSeconds(5400, soughtBack.state.lastPositionSeconds)).toBe(3600);
    expect(soughtBack.state.remainingTimerSeconds).toBe(900);
  });

  // Cases 1-3, 10-11: Real Express + MySQL Persistence, Validation, Refresh/Reopen & Isolation
  it('persists timer sessions in MySQL, enforces max duration on server, restores unfinished sessions, and syncs Study Tracker', async () => {
    const app = createApp();
    const deviceA = `timer-dev-a-${Date.now()}`;
    const deviceB = `timer-dev-b-${Date.now()}`;

    // Create real lecture LearningResource for device A synchronously in MySQL
    const createRes = await request(app)
      .post('/api/v1/resources/note')
      .set('X-Device-Id', deviceA)
      .send({
        title: `Physics 90m Lecture [${deviceA}]`,
        contentText: 'Electromagnetism Lecture 1 notes',
      });
    expect([200, 201]).toContain(createRes.status);
    const resourceId = createRes.body.data.id as string;
    expect(resourceId).toBeTruthy();
    createdResourceIds.push(resourceId);

    try {
      // Reject timer > remaining lecture duration (e.g., 75m when 70m remains)
      const rejectTooLong = await request(app)
        .post(`/api/v1/resources/${resourceId}/study-timer`)
        .set('X-Device-Id', deviceA)
        .send({
          totalDurationSeconds: 5400, // 90m
          startPositionSeconds: 1200, // 20m watched -> 70m remaining
          selectedTimerSeconds: 4500, // 75m
        });
      expect(rejectTooLong.status).toBe(400);

      // Start valid 30m session at 20m watched
      const startRes = await request(app)
        .post(`/api/v1/resources/${resourceId}/study-timer`)
        .set('X-Device-Id', deviceA)
        .send({
          totalDurationSeconds: 5400,
          startPositionSeconds: 1200,
          selectedTimerSeconds: 1800,
        });
      expect(startRes.status).toBe(201);
      const sessionId = startRes.body.data.activeSession.id as string;
      expect(startRes.body.data.activeSession.status).toBe('RUNNING');

      // Cannot edit duration while RUNNING
      const rejectEditRunning = await request(app)
        .patch(`/api/v1/resources/${resourceId}/study-timer/${sessionId}`)
        .set('X-Device-Id', deviceA)
        .send({ selectedTimerSeconds: 1200 });
      expect(rejectEditRunning.status).toBe(400);

      // Simulate progress + pause before browser close/refresh
      const pauseRes = await request(app)
        .patch(`/api/v1/resources/${resourceId}/study-timer/${sessionId}`)
        .set('X-Device-Id', deviceA)
        .send({
          lastPositionSeconds: 1650,
          remainingTimerSeconds: 1350,
          actualStudySeconds: 450,
          status: 'PAUSED',
        });
      expect(pauseRes.status).toBe(200);

      // Case 10 & 11: Reopen/Refresh loads exact unfinished progress from MySQL
      const restoreRes = await request(app)
        .get(`/api/v1/resources/${resourceId}/study-timer`)
        .set('X-Device-Id', deviceA);
      expect(restoreRes.status).toBe(200);
      expect(restoreRes.body.data.lastPositionSeconds).toBe(1650);
      expect(restoreRes.body.data.activeSession.id).toBe(sessionId);
      expect(restoreRes.body.data.activeSession.remainingTimerSeconds).toBe(1350);
      expect(restoreRes.body.data.activeSession.actualStudySeconds).toBe(450);

      // Cross-device isolation: Device B cannot access Device A's lecture timer
      const isoRes = await request(app)
        .get(`/api/v1/resources/${resourceId}/study-timer`)
        .set('X-Device-Id', deviceB);
      expect(isoRes.status).toBe(404);

      // Finish lecture -> completes session & updates Study Tracker
      const completeRes = await request(app)
        .patch(`/api/v1/resources/${resourceId}/study-timer/${sessionId}`)
        .set('X-Device-Id', deviceA)
        .send({
          lastPositionSeconds: 5400,
          remainingTimerSeconds: 900,
          actualStudySeconds: 900,
          status: 'COMPLETED',
          lectureCompleted: true,
        });
      expect(completeRes.status).toBe(200);
      expect(completeRes.body.data.lectureCompleted).toBe(true);
      expect(completeRes.body.data.activeSession).toBeNull();

      const tracker = await request(app)
        .get('/api/v1/users/me/study-tracker')
        .set('X-Device-Id', deviceA);
      expect(tracker.status).toBe(200);
      expect(tracker.body.data.lecturesCompleted.length).toBeGreaterThanOrEqual(1);
    } finally {
      await prisma.learningResource.delete({ where: { id: resourceId } }).catch(() => {});
    }
  });
});
