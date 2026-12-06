import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type ComprehensiveAnalyticsDTO,
  type ExamCountdownDTO,
  type StudyPlanDTO,
} from '@universal-ai-learning/shared';
import { Link } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { mobilePlannerApi } from '../../../src/lib/plannerApi';

type PlannerTab = 'PLANNER' | 'ANALYTICS';

export default function MobilePlannerAndAnalyticsScreen() {
  const [tab, setTab] = useState<PlannerTab>('PLANNER');
  const [plans, setPlans] = useState<StudyPlanDTO[]>([]);
  const [countdown, setCountdown] = useState<ExamCountdownDTO | null>(null);
  const [analytics, setAnalytics] = useState<ComprehensiveAnalyticsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [pRes, cRes, aRes] = await Promise.all([
        mobilePlannerApi.listPlans(),
        mobilePlannerApi.getCountdown(),
        mobilePlannerApi.getAnalytics(),
      ]);
      setPlans(pRes.plans);
      setCountdown(cRes.countdown);
      setAnalytics(aRes.analytics);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load planner and analytics.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadData(true)}
            tintColor={BRAND_COLORS.electricBlue}
          />
        }
      >
        <Text style={styles.title}>Smart Planner &amp; Analytics</Text>
        <Text style={styles.subtitle}>
          Personalized schedules, syllabus progress, spaced revision &amp; real analytics
        </Text>

        <View style={styles.segment}>
          <Pressable
            onPress={() => setTab('PLANNER')}
            style={[styles.segBtn, tab === 'PLANNER' && styles.segBtnActive]}
          >
            <Text style={[styles.segText, tab === 'PLANNER' && styles.segTextActive]}>
              Study Planner
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setTab('ANALYTICS')}
            style={[styles.segBtn, tab === 'ANALYTICS' && styles.segBtnActive]}
          >
            <Text style={[styles.segText, tab === 'ANALYTICS' && styles.segTextActive]}>
              Analytics
            </Text>
          </Pressable>
        </View>

        {loading ? (
          <ActivityIndicator color={BRAND_COLORS.electricBlue} style={styles.loader} />
        ) : error ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Backend Notice</Text>
            <Text style={styles.cardBody}>{error}</Text>
          </View>
        ) : tab === 'PLANNER' ? (
          <>
            {countdown && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Exam Countdown &amp; Syllabus</Text>
                <Text style={styles.cardBody}>
                  {countdown.goalTitle} •{' '}
                  {countdown.daysRemaining !== null
                    ? `${countdown.daysRemaining} days left`
                    : 'No exam date set'}
                </Text>
                <Text style={styles.muted}>
                  Syllabus completion: {countdown.completionPercent}% ({countdown.completedCount}/
                  {countdown.totalItems})
                </Text>
              </View>
            )}

            <View style={styles.navGrid}>
              <Link href="/(app)/planner-goals" asChild>
                <Pressable style={styles.navCard}>
                  <Ionicons name="flag-outline" size={20} color={BRAND_COLORS.electricBlue} />
                  <Text style={styles.navTitle}>Goals &amp; Hours</Text>
                </Pressable>
              </Link>
              <Link href="/(app)/planner-schedule" asChild>
                <Pressable style={styles.navCard}>
                  <Ionicons name="calendar-outline" size={20} color={BRAND_COLORS.electricBlue} />
                  <Text style={styles.navTitle}>Schedule &amp; Adapt</Text>
                </Pressable>
              </Link>
              <Link href="/(app)/planner-syllabus" asChild>
                <Pressable style={styles.navCard}>
                  <Ionicons name="list-outline" size={20} color={BRAND_COLORS.electricBlue} />
                  <Text style={styles.navTitle}>Syllabus Tracker</Text>
                </Pressable>
              </Link>
              <Link href="/(app)/planner-revisions" asChild>
                <Pressable style={styles.navCard}>
                  <Ionicons name="refresh-outline" size={20} color={BRAND_COLORS.electricBlue} />
                  <Text style={styles.navTitle}>Revisions &amp; Weak</Text>
                </Pressable>
              </Link>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Active Plans ({plans.length})</Text>
              {plans.length === 0 ? (
                <Text style={styles.muted}>
                  No plans yet. Configure Goal &amp; Hours then generate in Schedule &amp; Adapt.
                </Text>
              ) : (
                plans.map((p) => (
                  <View key={p.id} style={styles.row}>
                    <Text style={styles.rowTitle}>{p.title}</Text>
                    <Text style={styles.rowMeta}>
                      {p.planKind} • {p.dailyTargetMinutes}m/day • {p.tasks.length} tasks
                    </Text>
                  </View>
                ))
              )}
            </View>
          </>
        ) : analytics ? (
          <>
            <View style={styles.noticeCard}>
              <Text style={styles.noticeText}>{analytics.honestyNotice}</Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Study Consistency &amp; Tasks</Text>
              <Text style={styles.cardBody}>
                Daily: {analytics.study.dailyMinutes}m • Weekly: {analytics.study.weeklyMinutes}m •
                Monthly: {analytics.study.monthlyMinutes}m
              </Text>
              <Text style={styles.muted}>
                Tasks: {analytics.study.completedTasks} completed, {analytics.study.pendingTasks}{' '}
                pending, {analytics.study.missedTasks} missed
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Practice &amp; Mock Exams</Text>
              <Text style={styles.cardBody}>
                Attempted: {analytics.practice.questionsAttempted} • Accuracy:{' '}
                {analytics.practice.accuracyPercent}% • Avg Time:{' '}
                {analytics.practice.avgTimePerQuestionSeconds}s/Q
              </Text>
              <Text style={styles.muted}>
                Mocks completed: {analytics.examination.mockTestsCompleted} • Avg Score:{' '}
                {analytics.examination.avgScorePercent !== null
                  ? `${analytics.examination.avgScorePercent}%`
                  : '—'}
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Revision Retention</Text>
              <Text style={styles.cardBody}>
                Revised: {analytics.revision.topicsRevised} • Overdue:{' '}
                {analytics.revision.overdueRevisions} • Retention:{' '}
                {analytics.revision.revisionAccuracyPercent}%
              </Text>
            </View>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BRAND_COLORS.navyPrimary },
  scroll: { padding: 18, paddingBottom: 32 },
  title: { color: '#FFF', fontSize: 22, fontWeight: '800' },
  subtitle: { color: BRAND_COLORS.lightBlue, fontSize: 13, marginTop: 4, marginBottom: 14 },
  segment: {
    flexDirection: 'row',
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
  },
  segBtn: { flex: 1, minHeight: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segBtnActive: { backgroundColor: BRAND_COLORS.electricBlue },
  segText: { color: BRAND_COLORS.lightBlue, fontWeight: '600', fontSize: 13 },
  segTextActive: { color: '#FFF', fontWeight: '700' },
  loader: { marginVertical: 24 },
  navGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  navCard: {
    width: '48%',
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(197,215,255,0.2)',
    gap: 8,
  },
  navTitle: { color: '#FFF', fontSize: 13, fontWeight: '700' },
  card: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.2)',
    marginBottom: 12,
  },
  noticeCard: { backgroundColor: 'rgba(59,130,246,0.16)', borderRadius: 12, padding: 12, marginBottom: 12 },
  noticeText: { color: BRAND_COLORS.lightBlue, fontSize: 12 },
  cardTitle: { color: '#FFF', fontSize: 16, fontWeight: '700', marginBottom: 6 },
  cardBody: { color: '#FFF', fontSize: 13, marginBottom: 6 },
  muted: { color: BRAND_COLORS.lightBlue, fontSize: 13, lineHeight: 19 },
  row: { paddingTop: 10, marginTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(197,215,255,0.14)' },
  rowTitle: { color: '#FFF', fontSize: 14, fontWeight: '600' },
  rowMeta: { color: BRAND_COLORS.lightBlue, fontSize: 12, marginTop: 2 },
});
