import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { prisma } from '../config/database';

describe('PW Batch Lecture Workspace & Smart Timer Sync (Real MySQL)', () => {
  it('persists PW batch lecture workspace, teacher, timer sync without auto-completing, and questionsAttempted', async () => {
    const app = createApp();
    const deviceId = `pw_workspace_test_${Date.now()}`;
    let batchId: string | null = null;
    let resourceId: string | null = null;

    try {
      // 1. Create batch & reject credential payloads on lecture creation
      const batchRes = await request(app)
        .post('/api/v1/integrations/pw/batches')
        .set('X-Device-Id', deviceId)
        .send({
          batchName: 'Arjuna JEE Live Batch',
          batchUrl: 'https://www.pw.live/study/batches/arjuna-jee',
          examCategory: 'JEE',
          subjects: ['Physics', 'Chemistry'],
        });
      expect(batchRes.status).toBe(201);
      batchId = batchRes.body.data.id as string;
      const physicsSubId = batchRes.body.data.subjects[0].id as string;

      const credReject = await request(app)
        .post(`/api/v1/integrations/pw/batches/${batchId}/links`)
        .set('X-Device-Id', deviceId)
        .send({
          title: 'Bad Payload',
          externalUrl: 'https://www.pw.live/study/batches/arjuna-jee/lec-1',
          password: 'never-allow-pw-password',
        });
      expect(credReject.status).toBe(400);

      // 2. Add PW lecture with teacherName + 90m duration
      const linkRes = await request(app)
        .post(`/api/v1/integrations/pw/batches/${batchId}/links`)
        .set('X-Device-Id', deviceId)
        .send({
          subjectId: physicsSubId,
          itemType: 'LECTURE',
          title: 'Work Power & Energy Lecture 01',
          teacherName: 'Rajwant Sir',
          externalUrl: 'https://www.pw.live/study/batches/arjuna-jee/wpe-lec-1',
          durationMinutes: 90,
        });
      expect(linkRes.status).toBe(201);
      expect(linkRes.body.data.teacherName).toBe('Rajwant Sir');
      expect(linkRes.body.data.progressMode).toBe('ESTIMATED');
      const linkId = linkRes.body.data.id as string;

      // 3. Open lecture workspace -> creates linked companion LearningResource without fake transcripts
      const openRes = await request(app)
        .post(`/api/v1/integrations/pw/links/${linkId}/open-workspace`)
        .set('X-Device-Id', deviceId);
      expect(openRes.status).toBe(200);
      expect(openRes.body.data.resource.id).toBeTruthy();
      expect(openRes.body.data.link.hasAccessibleTranscript).toBe(false);
      resourceId = openRes.body.data.resource.id as string;

      // 4. Start & finish Smart Study Timer (EXPIRED) -> saves watched/position WITHOUT marking lecture complete
      const timerStart = await request(app)
        .post(`/api/v1/resources/${resourceId}/study-timer`)
        .set('X-Device-Id', deviceId)
        .send({
          totalDurationSeconds: 5400, // 90 min
          startPositionSeconds: 0,
          selectedTimerSeconds: 1800, // 30 min
        });
      expect(timerStart.status).toBe(201);
      const sessionId = timerStart.body.data.activeSession.id as string;

      const timerExpire = await request(app)
        .patch(`/api/v1/resources/${resourceId}/study-timer/${sessionId}`)
        .set('X-Device-Id', deviceId)
        .send({
          lastPositionSeconds: 1800,
          remainingTimerSeconds: 0,
          actualStudySeconds: 1800,
          status: 'EXPIRED',
          lectureCompleted: false,
        });
      expect(timerExpire.status).toBe(200);

      // 5. Update questionsAttempted & confirm isCompleted is still false after timer expiry
      const qUpdate = await request(app)
        .patch(`/api/v1/integrations/pw/links/${linkId}`)
        .set('X-Device-Id', deviceId)
        .send({ questionsAttempted: 12 });
      expect(qUpdate.status).toBe(200);
      expect(qUpdate.body.data.isCompleted).toBe(false);
      expect(qUpdate.body.data.lastPositionSeconds).toBe(1800);
      expect(qUpdate.body.data.watchedSeconds).toBe(1800);
      expect(qUpdate.body.data.questionsAttempted).toBe(12);
    } finally {
      if (batchId) {
        await prisma.connectedBatch
          .deleteMany({ where: { id: batchId } })
          .catch(() => {});
      }
      if (resourceId) {
        await prisma.learningResource
          .deleteMany({ where: { id: resourceId } })
          .catch(() => {});
      }
    }
  });
});
