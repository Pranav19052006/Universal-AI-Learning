import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type AchievementDTO,
  type StudentPointsDTO,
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

export default function MobileAchievementsScreen() {
  const router = useRouter();
  const [items, setItems] = useState<AchievementDTO[]>([]);
  const [points, setPoints] = useState<StudentPointsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    mobileEngagementApi
      .listAchievements()
      .then((res) => {
        setItems(res.achievements);
        setPoints(res.points);
      })
      .catch((err) =>
        setError(
          err instanceof MobileApiError
            ? err.message
            : 'Unable to load achievements.',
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
        <Text style={styles.title}>Achievements &amp; Badges</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {points && (
          <View style={styles.card}>
            <Text style={styles.badge}>VERIFIED SCORE</Text>
            <Text style={styles.heading}>
              {points.totalPoints} Points • Level {points.level}
            </Text>
          </View>
        )}

        {loading ? (
          <ActivityIndicator color={BRAND_COLORS.electricBlue} />
        ) : error ? (
          <View style={styles.card}>
            <Text style={styles.body}>{error}</Text>
          </View>
        ) : (
          items.map((a) => (
            <View
              key={a.id}
              style={[styles.card, a.earned && styles.earnedCard]}
            >
              <View style={styles.row}>
                <Text style={styles.badge}>
                  {a.category} • +{a.points} PTS
                </Text>
                <Text style={a.earned ? styles.unlockedText : styles.lockedText}>
                  {a.earned
                    ? 'EARNED'
                    : `${a.currentProgress}/${a.threshold}`}
                </Text>
              </View>
              <Text style={styles.heading}>{a.title}</Text>
              <Text style={styles.body}>{a.description}</Text>
            </View>
          ))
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
  earnedCard: { borderColor: '#34D399' },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  badge: { color: BRAND_COLORS.electricBlue, fontSize: 10, fontWeight: '700' },
  unlockedText: { color: '#34D399', fontSize: 11, fontWeight: '700' },
  lockedText: { color: BRAND_COLORS.lightBlue, fontSize: 11, fontWeight: '600' },
  heading: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  body: { color: BRAND_COLORS.lightBlue, fontSize: 13 },
});
