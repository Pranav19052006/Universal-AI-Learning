import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  BRAND_IDENTITY,
  type DashboardSummaryData,
} from '@universal-ai-learning/shared';
import { Link } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMobileAuth } from '../../../src/context/AuthContext';
import {
  API_BASE_URL,
  MobileApiError,
  mobileApiRequest,
} from '../../../src/lib/apiClient';
import {
  mobileStudyTrackerApi,
  type MobileServerStudyTrackerSnapshot,
} from '../../../src/lib/studyTrackerApi';

const SERVER_ORIGIN = API_BASE_URL.replace(/\/api\/v1$/, '');
const OFFICIAL_LOGO = require('../../../../web/public/vidya-vigyan-logo.jpg');

function computeDaysRemaining(dateIso: string | null | undefined): number | null {
  if (!dateIso) return null;
  const target = new Date(dateIso).getTime();
  if (Number.isNaN(target)) return null;
  const diffDays = Math.ceil((target - Date.now()) / (1000 * 60 * 60 * 24));
  return diffDays;
}

export default function MobileHomeDashboardScreen() {
  const { profile } = useMobileAuth();
  const [dashboard, setDashboard] = useState<DashboardSummaryData | null>(null);
  const [trackerSnap, setTrackerSnap] =
    useState<MobileServerStudyTrackerSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [data, snap] = await Promise.all([
        mobileApiRequest<DashboardSummaryData>('/users/me/dashboard', {
          method: 'GET',
        }),
        mobileStudyTrackerApi.fetchSnapshot(),
      ]);
      setDashboard(data);
      setTrackerSnap(snap);
    } catch (err) {
      setError(
        err instanceof MobileApiError
          ? err.message
          : 'Unable to load your dashboard right now.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchDashboard(false);
  }, [fetchDashboard]);

  const avatarUri = profile?.avatarUrl
    ? profile.avatarUrl.startsWith('http')
      ? profile.avatarUrl
      : `${SERVER_ORIGIN}${profile.avatarUrl}`
    : null;

  const daysToTarget = computeDaysRemaining(
    profile?.learningPreferences.targetCompletionDate,
  );

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void fetchDashboard(true)}
            tintColor={BRAND_COLORS.electricBlue}
          />
        }
      >
        {/* Official VIDYA × VIGYAN Mobile App Header */}
        <View style={styles.brandBar}>
          <View style={styles.brandLogoFrame}>
            <Image
              source={OFFICIAL_LOGO}
              style={styles.brandLogoImage}
              resizeMode="contain"
              accessibilityLabel="VIDYA × VIGYAN official logo"
            />
          </View>
          <View style={styles.flex}>
            <Text style={styles.brandBarTitle}>{BRAND_IDENTITY.brandMarkTitle}</Text>
            <Text style={styles.brandBarSub}>{BRAND_IDENTITY.poweredByProduct}</Text>
          </View>
        </View>

        {/* Top Greeting & Avatar + Notifications */}
        <View style={styles.headerRow}>
          <View style={styles.userRow}>
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarInitial}>
                  {(profile?.fullName?.[0] ?? 'U').toUpperCase()}
                </Text>
              </View>
            )}
            <View style={styles.flex}>
              <Text style={styles.welcomeLabel}>Instant Study Workspace,</Text>
              <Text style={styles.userName} numberOfLines={1}>
                {profile?.fullName ?? 'Student Learner'}
              </Text>
            </View>
          </View>

          <Link href="/(app)/notifications" asChild>
            <Pressable
              style={styles.iconBtn}
              accessibilityRole="button"
              accessibilityLabel="Notifications"
            >
              <Ionicons
                name="notifications-outline"
                size={22}
                color={BRAND_COLORS.white}
              />
              {dashboard && dashboard.unreadNotificationCount > 0 ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {dashboard.unreadNotificationCount}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          </Link>
        </View>

        {/* Daily Study Goal & Countdown Banner */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View>
              <Text style={styles.heroEyebrow}>DAILY STUDY GOAL</Text>
              <Text style={styles.heroValue}>
                {profile?.dailyStudyMinutes ?? 60} mins / day
              </Text>
              <Text style={styles.heroSub}>
                {profile?.learnerCategory ?? 'Track unset'} •{' '}
                {profile?.targetExamName ?? 'Set target exam in Profile'}
              </Text>
            </View>
            <View style={styles.countdownBox}>
              <Text style={styles.countdownValue}>
                {daysToTarget !== null ? `${Math.max(0, daysToTarget)}d` : '—'}
              </Text>
              <Text style={styles.countdownLabel}>Countdown</Text>
            </View>
          </View>

          {/* Quick Actions: Import Material, Study Tracker, Weekly Test, PW Batches, AI Engine, Practice */}
          <View style={styles.quickActions}>
            <Link href="/(app)/import-material" asChild>
              <Pressable style={styles.quickBtn}>
                <Ionicons name="add-circle-outline" size={18} color="#FFF" />
                <Text style={styles.quickBtnText}>Add Lecture</Text>
              </Pressable>
            </Link>
            <Link href={'/(app)/study-tracker' as never} asChild>
              <Pressable style={styles.quickBtn}>
                <Ionicons name="flame-outline" size={18} color="#86EFAC" />
                <Text style={styles.quickBtnText}>Tracker</Text>
              </Pressable>
            </Link>
            <Link href={'/(app)/weekly-test' as never} asChild>
              <Pressable style={styles.quickBtn}>
                <Ionicons name="trophy-outline" size={18} color="#93C5FD" />
                <Text style={styles.quickBtnText}>Weekly Test</Text>
              </Pressable>
            </Link>
            <Link href="/(app)/integrations" asChild>
              <Pressable style={styles.quickBtn}>
                <Ionicons name="layers-outline" size={18} color="#FDBA74" />
                <Text style={styles.quickBtnText}>PW Batches</Text>
              </Pressable>
            </Link>
            <Link href="/(app)/ai-hub" asChild>
              <Pressable style={styles.quickBtn}>
                <Ionicons name="sparkles-outline" size={18} color="#FFF" />
                <Text style={styles.quickBtnText}>AI Engine</Text>
              </Pressable>
            </Link>
          </View>
        </View>

        {/* Study Tracker & Weekly Test Snapshot */}
        <View style={styles.statsRow}>
          <View style={styles.statTile}>
            <Text style={styles.statNumber}>{trackerSnap?.currentStreak ?? 0}d</Text>
            <Text style={styles.statLabel}>Study Streak</Text>
          </View>
          <View style={styles.statTile}>
            <Text style={styles.statNumber}>
              {trackerSnap?.lecturesCompleted.length ?? 0}
            </Text>
            <Text style={styles.statLabel}>Lectures Done</Text>
          </View>
          <View style={styles.statTile}>
            <Text style={styles.statNumber}>
              {(trackerSnap?.mistakeNotebook ?? []).filter((m) => !m.reviewed).length}
            </Text>
            <Text style={styles.statLabel}>Mistake Notes</Text>
          </View>
        </View>

        {loading ? (
          <View style={styles.statusCard}>
            <ActivityIndicator color={BRAND_COLORS.electricBlue} />
            <Text style={styles.statusText}>Loading your workspace...</Text>
          </View>
        ) : error ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorTitle}>Unable to Load Workspace</Text>
            <Text style={styles.errorBody}>{error}</Text>
            <Pressable
              onPress={() => void fetchDashboard(false)}
              style={styles.retryBtn}
            >
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          </View>
        ) : dashboard ? (
          <>
            {/* Study Progress & Stats */}
            <View style={styles.statsRow}>
              <View style={styles.statTile}>
                <Text style={styles.statNumber}>
                  {dashboard.stats.totalPracticeSessions}
                </Text>
                <Text style={styles.statLabel}>Practice Sessions</Text>
              </View>
              <View style={styles.statTile}>
                <Text style={styles.statNumber}>
                  {dashboard.stats.totalTestAttempts}
                </Text>
                <Text style={styles.statLabel}>Test Attempts</Text>
              </View>
              <View style={styles.statTile}>
                <Text style={styles.statNumber}>
                  {dashboard.stats.averageAccuracyPercent !== null
                    ? `${dashboard.stats.averageAccuracyPercent}%`
                    : '—'}
                </Text>
                <Text style={styles.statLabel}>Avg Accuracy</Text>
              </View>
            </View>

            {/* Today's Tasks / Active Study Plans */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Today&apos;s Tasks &amp; Plans</Text>
              {dashboard.activeStudyPlans.length === 0 ? (
                <Text style={styles.emptyText}>
                  No active study plans yet. Adaptive planner tasks will appear here once
                  created in Planner.
                </Text>
              ) : (
                dashboard.activeStudyPlans.map((plan) => (
                  <View key={plan.id} style={styles.listRow}>
                    <Text style={styles.rowTitle}>{plan.title}</Text>
                    <Text style={styles.rowMeta}>
                      {plan.dailyTargetMinutes} mins/day • {plan.status}
                    </Text>
                  </View>
                ))
              )}
            </View>

            {/* Continue Learning & Weak Topics */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Continue Learning &amp; Weak Topics</Text>
              <Text style={styles.emptyText}>
                {dashboard.recentPracticeSessions.length === 0
                  ? 'No weak topics flagged yet. Complete practice sessions or timed tests to generate mastery insights.'
                  : `Last practice: ${dashboard.recentPracticeSessions[0].sessionType} (${dashboard.recentPracticeSessions[0].correctCount}/${dashboard.recentPracticeSessions[0].totalQuestions})`}
              </Text>
            </View>

            {/* Upcoming / Configurable Examinations */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Upcoming &amp; Configurable Exams</Text>
                <Link href="/(app)/(tabs)/practice" style={styles.linkText}>
                  Explore
                </Link>
              </View>
              {dashboard.upcomingExams.length === 0 ? (
                <Text style={styles.emptyText}>
                  No active examinations found in database catalog.
                </Text>
              ) : (
                dashboard.upcomingExams.slice(0, 3).map((exam) => (
                  <View key={exam.id} style={styles.listRow}>
                    <Text style={styles.rowTitle}>{exam.name}</Text>
                    <Text style={styles.rowMeta}>
                      {exam.category} • {exam.durationMinutes} mins • {exam.totalMarks} marks
                    </Text>
                  </View>
                ))
              )}
            </View>

            {/* Recent Activity */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Motivation, Reminders &amp; Support</Text>
              <View style={styles.quickActions}>
                <Link href="/(app)/motivation" asChild>
                  <Pressable style={styles.quickBtn}>
                    <Text style={styles.quickBtnText}>Motivation</Text>
                  </Pressable>
                </Link>
                <Link href="/(app)/achievements" asChild>
                  <Pressable style={styles.quickBtn}>
                    <Text style={styles.quickBtnText}>Badges</Text>
                  </Pressable>
                </Link>
                <Link href="/(app)/support" asChild>
                  <Pressable style={styles.quickBtn}>
                    <Text style={styles.quickBtnText}>Support</Text>
                  </Pressable>
                </Link>
              </View>
            </View>

            {/* Recent Activity */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Recent Activity</Text>
              {dashboard.recentTestAttempts.length === 0 &&
              dashboard.recentPracticeSessions.length === 0 ? (
                <Text style={styles.emptyText}>
                  No recent test attempts or practice sessions recorded yet.
                </Text>
              ) : (
                dashboard.recentTestAttempts.map((attempt) => (
                  <View key={attempt.id} style={styles.listRow}>
                    <Text style={styles.rowTitle}>{attempt.title}</Text>
                    <Text style={styles.rowMeta}>
                      {attempt.status} • Score: {attempt.totalScore ?? 'Pending'}/
                      {attempt.maxScore}
                    </Text>
                  </View>
                ))
              )}
            </View>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BRAND_COLORS.navyPrimary },
  flex: { flex: 1 },
  scroll: { padding: 18, paddingBottom: 32 },
  brandBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'rgba(249, 143, 8, 0.35)',
    marginBottom: 14,
  },
  brandLogoFrame: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: BRAND_COLORS.white,
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandLogoImage: {
    width: '100%',
    height: '100%',
  },
  brandBarTitle: {
    color: BRAND_COLORS.white,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  brandBarSub: {
    color: BRAND_COLORS.saffron,
    fontSize: 11,
    fontWeight: '600',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  avatar: { width: 46, height: 46, borderRadius: 23 },
  avatarFallback: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: BRAND_COLORS.navySecondary,
    borderWidth: 1.5,
    borderColor: BRAND_COLORS.electricBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: { color: '#FFF', fontSize: 18, fontWeight: '700' },
  welcomeLabel: { color: BRAND_COLORS.lightBlue, fontSize: 12 },
  userName: { color: '#FFF', fontSize: 18, fontWeight: '700' },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: BRAND_COLORS.navySecondary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.2)',
  },
  badge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: BRAND_COLORS.electricBlue,
    borderRadius: 9,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: { color: '#FFF', fontSize: 10, fontWeight: '700' },
  heroCard: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.22)',
    marginBottom: 14,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  heroEyebrow: {
    color: BRAND_COLORS.electricBlue,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
  heroValue: { color: '#FFF', fontSize: 22, fontWeight: '800', marginTop: 4 },
  heroSub: { color: BRAND_COLORS.lightBlue, fontSize: 12, marginTop: 4 },
  countdownBox: {
    backgroundColor: BRAND_COLORS.navyPrimary,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.4)',
  },
  countdownValue: { color: '#FFF', fontSize: 18, fontWeight: '800' },
  countdownLabel: { color: BRAND_COLORS.lightBlue, fontSize: 10 },
  quickActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
  },
  quickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: BRAND_COLORS.electricBlue,
    borderRadius: 12,
    minHeight: 44,
    paddingHorizontal: 8,
  },
  quickBtnText: { color: '#FFF', fontSize: 12, fontWeight: '700' },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  statTile: {
    flex: 1,
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.16)',
  },
  statNumber: { color: '#FFF', fontSize: 18, fontWeight: '800' },
  statLabel: { color: BRAND_COLORS.lightBlue, fontSize: 11, marginTop: 2 },
  sectionCard: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.16)',
    marginBottom: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 8,
  },
  linkText: { color: BRAND_COLORS.electricBlue, fontSize: 13, fontWeight: '600' },
  emptyText: { color: BRAND_COLORS.lightBlue, fontSize: 13, lineHeight: 19 },
  listRow: {
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(197, 215, 255, 0.12)',
  },
  rowTitle: { color: '#FFF', fontSize: 14, fontWeight: '600' },
  rowMeta: { color: BRAND_COLORS.lightBlue, fontSize: 12, marginTop: 2 },
  statusCard: {
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  statusText: { color: BRAND_COLORS.lightBlue, fontSize: 13 },
  errorCard: {
    backgroundColor: '#451A03',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#F59E0B',
    marginBottom: 14,
  },
  errorTitle: { color: '#FDE68A', fontSize: 14, fontWeight: '700' },
  errorBody: { color: '#FEF3C7', fontSize: 12, marginTop: 4 },
  retryBtn: {
    marginTop: 10,
    backgroundColor: BRAND_COLORS.electricBlue,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 14,
    alignSelf: 'flex-start',
  },
  retryText: { color: '#FFF', fontSize: 12, fontWeight: '700' },
});
