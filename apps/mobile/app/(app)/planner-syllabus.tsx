import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type ExamCountdownDTO,
  type SyllabusProgressDTO,
  type SyllabusTopicStatus,
} from '@universal-ai-learning/shared';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { mobilePlannerApi } from '../../src/lib/plannerApi';

const STATUS_CYCLE: SyllabusTopicStatus[] = [
  'NOT_STARTED',
  'IN_PROGRESS',
  'COMPLETED',
  'NEEDS_REVISION',
];

export default function MobileSyllabusScreen() {
  const router = useRouter();
  const [items, setItems] = useState<SyllabusProgressDTO[]>([]);
  const [countdown, setCountdown] = useState<ExamCountdownDTO | null>(null);

  async function refresh() {
    try {
      const [sRes, cRes] = await Promise.all([
        mobilePlannerApi.listSyllabus(),
        mobilePlannerApi.getCountdown(),
      ]);
      setItems(sRes.items);
      setCountdown(cRes.countdown);
    } catch {
      // ignore initial error
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function cycleStatus(item: SyllabusProgressDTO) {
    const idx = STATUS_CYCLE.indexOf(item.status);
    const next = STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
    await mobilePlannerApi.updateSyllabus({
      subjectName: item.subjectName,
      chapterTitle: item.chapterTitle,
      topicTitle: item.topicTitle,
      status: next,
    });
    await refresh();
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color="#FFF" />
          </Pressable>
          <View style={styles.flex}>
            <Text style={styles.title}>Syllabus &amp; Countdown</Text>
            <Text style={styles.sub}>Tap topic status to cycle progress</Text>
          </View>
        </View>

        {countdown && (
          <View style={styles.card}>
            <Text style={styles.cdNum}>
              {countdown.daysRemaining !== null ? `${countdown.daysRemaining}d left` : '—'}
            </Text>
            <Text style={styles.cdSub}>
              {countdown.goalTitle} • {countdown.completionPercent}% complete
            </Text>
          </View>
        )}

        {items.map((item) => (
          <View key={item.id} style={styles.cardRow}>
            <View style={styles.flex}>
              <Text style={styles.topic}>{item.topicTitle}</Text>
              <Text style={styles.meta}>
                {item.subjectName} • {item.chapterTitle}
              </Text>
            </View>
            <Pressable onPress={() => void cycleStatus(item)} style={styles.badgeBtn}>
              <Text style={styles.badgeText}>{item.status.replace('_', ' ')}</Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BRAND_COLORS.navyPrimary },
  scroll: { padding: 16, gap: 10 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  backBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: BRAND_COLORS.navySecondary, alignItems: 'center', justifyContent: 'center' },
  title: { color: '#FFF', fontSize: 19, fontWeight: '800' },
  sub: { color: BRAND_COLORS.lightBlue, fontSize: 12 },
  card: { backgroundColor: BRAND_COLORS.navySecondary, borderRadius: 16, padding: 16 },
  cdNum: { color: '#FFF', fontSize: 26, fontWeight: '800' },
  cdSub: { color: BRAND_COLORS.lightBlue, fontSize: 12, marginTop: 2 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: BRAND_COLORS.navySecondary, borderRadius: 14, padding: 14 },
  topic: { color: '#FFF', fontSize: 14, fontWeight: '700' },
  meta: { color: BRAND_COLORS.lightBlue, fontSize: 11, marginTop: 2 },
  badgeBtn: { backgroundColor: BRAND_COLORS.electricBlue, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  badgeText: { color: '#FFF', fontSize: 10, fontWeight: '800' },
});
