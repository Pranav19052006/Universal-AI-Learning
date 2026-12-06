import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type ExamPerformanceAnalyticsDTO,
} from '@universal-ai-learning/shared';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { mobileExamApi } from '../../src/lib/examApi';

export default function MobileExamAnalyticsScreen() {
  const router = useRouter();
  const [analytics, setAnalytics] = useState<ExamPerformanceAnalyticsDTO | null>(null);

  useEffect(() => {
    mobileExamApi
      .getAnalytics()
      .then((res) => setAnalytics(res.analytics))
      .catch(() => setAnalytics(null));
  }, []);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color="#FFF" />
          </Pressable>
          <View style={styles.flex}>
            <Text style={styles.title}>Performance Analytics</Text>
            <Text style={styles.sub}>Accuracy, subjects, strong &amp; weak topics</Text>
          </View>
        </View>

        {!analytics ? (
          <ActivityIndicator color={BRAND_COLORS.electricBlue} />
        ) : (
          <>
            <View style={styles.noticeCard}>
              <Text style={styles.noticeText}>{analytics.comparativeNotice}</Text>
            </View>

            <View style={styles.statsRow}>
              <View style={styles.tile}>
                <Text style={styles.statVal}>{analytics.totalTests}</Text>
                <Text style={styles.statLabel}>Mock Tests</Text>
              </View>
              <View style={styles.tile}>
                <Text style={styles.statVal}>{analytics.totalDpps}</Text>
                <Text style={styles.statLabel}>DPPs</Text>
              </View>
              <View style={styles.tile}>
                <Text style={styles.statVal}>{analytics.overallAccuracyPercent}%</Text>
                <Text style={styles.statLabel}>Accuracy</Text>
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.secTitle}>Subject Breakdown</Text>
              {analytics.subjectPerformance.length === 0 ? (
                <Text style={styles.body}>Complete a test to inspect subject metrics.</Text>
              ) : (
                analytics.subjectPerformance.map((s) => (
                  <Text key={s.subjectName} style={styles.body}>
                    • {s.subjectName}: {s.accuracyPercent}% ({s.correct}/{s.total})
                  </Text>
                ))
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.secTitle}>Weak Topics Needing Revision</Text>
              <Text style={styles.body}>
                {analytics.weakTopics.length > 0
                  ? analytics.weakTopics.join(', ')
                  : 'No weak topics flagged yet.'}
              </Text>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BRAND_COLORS.navyPrimary },
  scroll: { padding: 16, gap: 12 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: BRAND_COLORS.navySecondary, alignItems: 'center', justifyContent: 'center' },
  title: { color: '#FFF', fontSize: 19, fontWeight: '800' },
  sub: { color: BRAND_COLORS.lightBlue, fontSize: 12 },
  noticeCard: { backgroundColor: 'rgba(59,130,246,0.16)', borderRadius: 12, padding: 12 },
  noticeText: { color: BRAND_COLORS.lightBlue, fontSize: 12 },
  statsRow: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, backgroundColor: BRAND_COLORS.navySecondary, borderRadius: 14, padding: 14, alignItems: 'center' },
  statVal: { color: '#FFF', fontSize: 20, fontWeight: '800' },
  statLabel: { color: BRAND_COLORS.lightBlue, fontSize: 11, marginTop: 2 },
  card: { backgroundColor: BRAND_COLORS.navySecondary, borderRadius: 14, padding: 14, gap: 6 },
  secTitle: { color: '#FFF', fontSize: 14, fontWeight: '700' },
  body: { color: BRAND_COLORS.lightBlue, fontSize: 13 },
});
