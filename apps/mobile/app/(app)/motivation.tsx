import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type MotivationDashboardDTO,
} from '@universal-ai-learning/shared';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MobileApiError } from '../../src/lib/apiClient';
import { mobileEngagementApi } from '../../src/lib/engagementApi';

export default function MobileMotivationScreen() {
  const router = useRouter();
  const [data, setData] = useState<MotivationDashboardDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    mobileEngagementApi
      .getMotivationDashboard()
      .then(setData)
      .catch((err) =>
        setError(
          err instanceof MobileApiError
            ? err.message
            : 'Unable to load motivation dashboard.',
        ),
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#FFF" />
        </Pressable>
        <Text style={styles.title}>Motivation Hub</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {loading ? (
          <ActivityIndicator color={BRAND_COLORS.electricBlue} />
        ) : error ? (
          <View style={styles.card}>
            <Text style={styles.body}>{error}</Text>
          </View>
        ) : data ? (
          <>
            <View style={styles.card}>
              <Text style={styles.badge}>VERIFIED DAILY FOCUS</Text>
              <Text style={styles.heading}>{data.dailyMessage}</Text>
              <Text style={styles.body}>{data.encouragementNote}</Text>
            </View>

            <View style={styles.twoCol}>
              <Pressable
                onPress={() => router.push('/(app)/streaks' as never)}
                style={[styles.card, styles.flex]}
              >
                <Text style={styles.badge}>STREAK</Text>
                <Text style={styles.metric}>{data.streak.currentStreak} days</Text>
                <Text style={styles.body}>Longest: {data.streak.longestStreak}d</Text>
              </Pressable>

              <Pressable
                onPress={() => router.push('/(app)/achievements' as never)}
                style={[styles.card, styles.flex]}
              >
                <Text style={styles.badge}>POINTS</Text>
                <Text style={styles.metric}>{data.points.totalPoints} pts</Text>
                <Text style={styles.body}>Level {data.points.level}</Text>
              </Pressable>
            </View>

            <View style={styles.card}>
              <Text style={styles.heading}>Weekly Verified Activity</Text>
              <Text style={styles.body}>
                Study Time: {data.weeklySummary.studyMinutes} mins ({data.weeklySummary.sessionsCount} sessions)
              </Text>
              <Text style={styles.body}>
                Completed Tasks: {data.weeklySummary.completedTasks} • Revisions: {data.weeklySummary.revisionsCompleted}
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
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(197, 215, 255, 0.16)',
  },
  backBtn: { padding: 6 },
  title: { color: '#FFF', fontSize: 18, fontWeight: '700' },
  scroll: { padding: 16, gap: 12 },
  card: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.2)',
    gap: 6,
  },
  twoCol: { flexDirection: 'row', gap: 10 },
  badge: { color: BRAND_COLORS.electricBlue, fontSize: 10, fontWeight: '700' },
  heading: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  metric: { color: '#FFF', fontSize: 22, fontWeight: '800' },
  body: { color: BRAND_COLORS.lightBlue, fontSize: 13 },
});
