import { Ionicons } from '@expo/vector-icons';
import { BRAND_COLORS } from '@universal-ai-learning/shared';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { mobileApiRequest } from '../../src/lib/apiClient';
import {
  formatMobileTimerHms,
  isOfficialPwLectureUrl,
  launchAuthorizedMobileLecture,
} from '../../src/lib/pwClassroomLauncher';

export default function MobileLectureClassroomScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    title?: string;
    url?: string;
    teacher?: string;
    durationMinutes?: string;
    resourceId?: string;
    batchName?: string;
    mode?: string;
  }>();

  const initialMode =
    params.mode === 'YOUTUBE' ? 'YOUTUBE' : 'PW_BATCH';
  const [sourceMode, setSourceMode] = useState<'PW_BATCH' | 'YOUTUBE'>(
    initialMode,
  );

  const lectureTitle = params.title || 'PW Batch Lecture';
  const lectureUrl = params.url || 'https://www.pw.live/study';
  const teacherName = params.teacher || '';
  const batchName = params.batchName || '';
  const durationMins = Number(params.durationMinutes || 0);
  const resourceId = params.resourceId || '';
  const isPwUrl = isOfficialPwLectureUrl(lectureUrl);

  // Study Timer state (HH:MM:SS) — explicitly tracks study time separate from PW playback telemetry
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [launchFeedback, setLaunchFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!isRunning) return;
    const id = setInterval(() => {
      setTimerSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [isRunning]);

  async function handleOpenPwLecture() {
    const res = await launchAuthorizedMobileLecture(lectureUrl, {
      canOpenURL: (u) => Linking.canOpenURL(u),
      openURL: (u) => Linking.openURL(u).then(() => undefined),
    });
    setLaunchFeedback(res.message);
  }

  function handlePauseAndSync() {
    setIsRunning(false);
    if (timerSeconds >= 30) {
      void mobileApiRequest('/users/me/study-tracker/activity', {
        method: 'POST',
        body: JSON.stringify({
          minutes: Math.max(1, Math.round(timerSeconds / 60)),
          topic: lectureTitle,
        }),
      }).catch(() => {});
    }
  }

  function handleResetTimer() {
    handlePauseAndSync();
    setTimerSeconds(0);
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* Classroom Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#FFF" />
        </Pressable>
        <View style={styles.flex}>
          <Text style={styles.title} numberOfLines={1}>
            Lecture Classroom
          </Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            VIDYA × VIGYAN • {batchName || (sourceMode === 'PW_BATCH' ? 'PW Batch' : 'YouTube')}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Top Lecture Source Switcher */}
        <View style={styles.switcherRow}>
          <Pressable
            onPress={() => setSourceMode('PW_BATCH')}
            style={[
              styles.switchBtn,
              sourceMode === 'PW_BATCH' && styles.switchPwActive,
            ]}
          >
            <Text
              style={[
                styles.switchText,
                sourceMode === 'PW_BATCH' && styles.switchPwActiveText,
              ]}
            >
              PW Batch
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setSourceMode('YOUTUBE')}
            style={[
              styles.switchBtn,
              sourceMode === 'YOUTUBE' && styles.switchYtActive,
            ]}
          >
            <Text
              style={[
                styles.switchText,
                sourceMode === 'YOUTUBE' && styles.switchYtActiveText,
              ]}
            >
              YouTube
            </Text>
          </Pressable>
        </View>

        {/* Video Area */}
        <View style={styles.cinemaCard}>
          <View style={styles.cinemaHeader}>
            <Text style={styles.cinemaTag}>
              {sourceMode === 'PW_BATCH' ? 'PW Batch' : 'YouTube'}
            </Text>
            {durationMins > 0 ? (
              <Text style={styles.durationText}>{durationMins} min</Text>
            ) : null}
          </View>

          <Text style={styles.lectureHeading}>{lectureTitle}</Text>
          {teacherName ? (
            <Text style={styles.teacherText}>Teacher: {teacherName}</Text>
          ) : null}

          <Pressable
            onPress={() => void handleOpenPwLecture()}
            style={styles.openPwPrimaryBtn}
          >
            <Ionicons name="open-outline" size={16} color="#00205C" />
            <Text style={styles.openPwPrimaryText}>
              {isPwUrl || sourceMode === 'PW_BATCH'
                ? 'Open PW Lecture'
                : 'Open Lecture'}
            </Text>
          </Pressable>

          {launchFeedback ? (
            <Text style={styles.feedbackText}>{launchFeedback}</Text>
          ) : null}
        </View>

        {/* Study Timer Panel */}
        <View style={styles.timerCard}>
          <View style={styles.timerHeader}>
            <Text style={styles.sectionTitle}>Study Timer</Text>
          </View>
          <Text style={styles.timerReadout}>
            {formatMobileTimerHms(timerSeconds)}
          </Text>

          <View style={styles.timerActions}>
            {!isRunning ? (
              <Pressable
                onPress={() => setIsRunning(true)}
                style={styles.startBtn}
              >
                <Text style={styles.startBtnText}>
                  {timerSeconds > 0 ? 'Resume' : 'Start'}
                </Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={handlePauseAndSync}
                style={styles.pauseBtn}
              >
                <Text style={styles.btnWhiteText}>Pause</Text>
              </Pressable>
            )}
            <Pressable onPress={handleResetTimer} style={styles.resetBtn}>
              <Text style={styles.btnWhiteText}>Reset</Text>
            </Pressable>
          </View>
        </View>

        {/* Classroom Study Tools: Lecture Notes & AI Doubt Solver */}
        <View style={styles.toolsCard}>
          <Text style={styles.sectionTitle}>Classroom Study Tools</Text>
          <View style={styles.toolsGrid}>
            <Link
              href={
                resourceId
                  ? {
                      pathname: '/(app)/ai-notes',
                      params: { resourceId, format: 'DETAILED' },
                    }
                  : '/(app)/ai-notes'
              }
              asChild
            >
              <Pressable style={styles.toolBtn}>
                <Ionicons name="document-text" size={18} color="#22D3EE" />
                <Text style={styles.toolBtnText}>Notes</Text>
              </Pressable>
            </Link>

            <Link
              href={
                resourceId
                  ? {
                      pathname: '/(app)/ai-tutor',
                      params: { resourceId },
                    }
                  : '/(app)/ai-tutor'
              }
              asChild
            >
              <Pressable style={styles.toolBtn}>
                <Ionicons name="help-circle" size={18} color="#A78BFA" />
                <Text style={styles.toolBtnText}>AI Doubt Solver</Text>
              </Pressable>
            </Link>

            <Link
              href={
                resourceId
                  ? {
                      pathname: '/(app)/ai-quiz',
                      params: { resourceId, qType: 'MCQ_SINGLE' },
                    }
                  : '/(app)/ai-quiz'
              }
              asChild
            >
              <Pressable style={styles.toolBtn}>
                <Ionicons name="sparkles" size={18} color="#F98F08" />
                <Text style={styles.toolBtnText}>NEET Quiz</Text>
              </Pressable>
            </Link>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#00205C' },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(6, 182, 212, 0.3)',
  },
  backBtn: { padding: 6 },
  title: { color: '#FFF', fontSize: 17, fontWeight: '800' },
  subtitle: { color: '#67E8F9', fontSize: 11 },
  scroll: { padding: 16, paddingBottom: 40, gap: 14 },
  switcherRow: {
    flexDirection: 'row',
    backgroundColor: '#071B45',
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(6, 182, 212, 0.35)',
    gap: 6,
  },
  switchBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 10,
  },
  switchPwActive: { backgroundColor: BRAND_COLORS.orangeAccent },
  switchYtActive: { backgroundColor: '#06B6D4' },
  switchText: { color: '#C7DCFF', fontWeight: '700', fontSize: 13 },
  switchPwActiveText: { color: '#00205C', fontWeight: '800' },
  switchYtActiveText: { color: '#00205C', fontWeight: '800' },
  cinemaCard: {
    backgroundColor: '#020817',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(6, 182, 212, 0.4)',
    gap: 10,
  },
  cinemaHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cinemaTag: {
    color: BRAND_COLORS.orangeAccent,
    fontSize: 11,
    fontWeight: '800',
  },
  durationText: { color: '#67E8F9', fontSize: 11, fontWeight: '700' },
  lectureHeading: { color: '#FFF', fontSize: 16, fontWeight: '800' },
  teacherText: { color: '#FDBA74', fontSize: 12, fontWeight: '600' },
  complianceBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#071B45',
    borderRadius: 12,
    padding: 10,
    alignItems: 'flex-start',
  },
  complianceText: { color: '#C7DCFF', fontSize: 11, flex: 1, lineHeight: 16 },
  openPwPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: BRAND_COLORS.orangeAccent,
    borderRadius: 12,
    paddingVertical: 12,
  },
  openPwPrimaryText: { color: '#00205C', fontWeight: '800', fontSize: 13 },
  feedbackText: { color: '#67E8F9', fontSize: 11 },
  timerCard: {
    backgroundColor: '#071B45',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.35)',
    gap: 8,
  },
  timerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: { color: '#FFF', fontSize: 15, fontWeight: '800' },
  estimatedPill: {
    color: '#FDE68A',
    backgroundColor: 'rgba(245, 158, 11, 0.18)',
    fontSize: 10,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  timerReadout: {
    color: '#22D3EE',
    fontSize: 28,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 1,
  },
  timerHint: { color: '#C7DCFF', fontSize: 11, textAlign: 'center' },
  timerActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  startBtn: {
    flex: 1,
    backgroundColor: BRAND_COLORS.orangeAccent,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  startBtnText: { color: '#00205C', fontWeight: '800', fontSize: 13 },
  pauseBtn: {
    flex: 1,
    backgroundColor: '#3B82F6',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  resetBtn: {
    backgroundColor: '#102C5C',
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(6, 182, 212, 0.45)',
  },
  btnWhiteText: { color: '#FFF', fontWeight: '800', fontSize: 13 },
  toolsCard: {
    backgroundColor: '#071B45',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.35)',
    gap: 10,
  },
  toolsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#102C5C',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.2)',
  },
  toolBtnText: { color: '#FFF', fontSize: 12, fontWeight: '700' },
});
