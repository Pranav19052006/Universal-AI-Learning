import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type StudentPointsDTO,
  type StudentStreakDTO,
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

export default function MobileStreaksScreen() {
  const router = useRouter();
  const [streak, setStreak] = useState<StudentStreakDTO | null>(null);
  const [points, setPoints] = useState<StudentPointsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    mobileEngagementApi
      .getStreaks()
      .then((res) => {
        setStreak(res.streak);
        setPoints(res.points);
      })
      .catch((err) =>
        setError(err instanceof MobileApiError ? err.message : 'Unable to load streak.'),
      )
      .finally(() => setLoading(false));
  }, []);

  async function handleCheckin() {
    setMessage(null);
    setError(null);
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
      const res = await mobileEngagementApi.checkinStreak(tz);
      setStreak(res.streak);
      setPoints(res.points);
      setMessage(`Verified study check-in recorded (${res.streak.timezone}).`);
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Check-in failed.');
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#FFF" />
        </Pressable>
        <Text style={styles.title}>Learning Streaks</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {message ? <Text style={styles.successBox}>{message}</Text> : null}
        {error ? <Text style={styles.errorBox}>{error}</Text> : null}

        {loading || !streak || !points ? (
          <ActivityIndicator color={BRAND_COLORS.electricBlue} />
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.badge}>CURRENT STREAK</Text>
              <Text style={styles.metric}>{streak.currentStreak} Days</Text>
              <Text style={styles.body}>
                Longest: {streak.longestStreak} days • Total active days: {streak.totalActiveDays}
              </Text>
              <Text style={styles.body}>
                Timezone: {streak.timezone} • Last active: {streak.lastActivityDateKey ?? 'None'}
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.badge}>POINTS &amp; LEVEL</Text>
              <Text style={styles.heading}>
                Level {points.level} ({points.totalPoints} / {points.nextLevelPoints} pts)
              </Text>
            </View>

            <Pressable onPress={() => void handleCheckin()} style={styles.primaryBtn}>
              <Text style={styles.btnText}>Record Active Study Day</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BRAND_COLORS.navyPrimary },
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
  badge: { color: BRAND_COLORS.electricBlue, fontSize: 10, fontWeight: '700' },
  metric: { color: '#FFF', fontSize: 28, fontWeight: '800' },
  heading: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  body: { color: BRAND_COLORS.lightBlue, fontSize: 13 },
  primaryBtn: {
    backgroundColor: BRAND_COLORS.electricBlue,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  btnText: { color: '#FFF', fontSize: 14, fontWeight: '700' },
  successBox: { backgroundColor: '#065F46', color: '#D1FAE5', padding: 10, borderRadius: 10 },
  errorBox: { backgroundColor: '#7F1D1D', color: '#FEE2E2', padding: 10, borderRadius: 10 },
});
