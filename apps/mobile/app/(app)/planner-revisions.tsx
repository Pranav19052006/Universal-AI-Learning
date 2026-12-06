import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type RevisionCenterSummaryDTO,
  type RevisionRating,
  type WeakTopicInsightDTO,
} from '@universal-ai-learning/shared';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { mobilePlannerApi } from '../../src/lib/plannerApi';

export default function MobileRevisionsAndWeakScreen() {
  const router = useRouter();
  const [summary, setSummary] = useState<RevisionCenterSummaryDTO | null>(null);
  const [weakTopics, setWeakTopics] = useState<WeakTopicInsightDTO[]>([]);

  async function refresh() {
    try {
      const [rRes, wRes] = await Promise.all([
        mobilePlannerApi.getRevisionCenter(),
        mobilePlannerApi.getWeakTopics(),
      ]);
      setSummary(rRes.summary);
      setWeakTopics(wRes.weakTopics);
    } catch {
      // ignore initial error
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function rate(id: string, rating: RevisionRating) {
    await mobilePlannerApi.rateRevision(id, rating);
    await refresh();
  }

  const dueItems = summary ? [...summary.overdueList, ...summary.todayList] : [];

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color="#FFF" />
          </Pressable>
          <View style={styles.flex}>
            <Text style={styles.title}>Revision &amp; Weak Topics</Text>
            <Text style={styles.sub}>Spaced repetition queue &amp; diagnostic alerts</Text>
          </View>
        </View>

        <Text style={styles.secHead}>Due &amp; Overdue Revisions ({dueItems.length})</Text>
        {dueItems.map((item) => (
          <View key={item.id} style={styles.card}>
            <Text style={styles.itemMeta}>
              {item.sourceKind} • Interval {item.intervalDays}d
            </Text>
            <Text style={styles.itemTitle}>{item.title}</Text>
            <View style={styles.btnRow}>
              {(['AGAIN', 'DIFFICULT', 'GOOD', 'EASY'] as RevisionRating[]).map((r) => (
                <Pressable key={r} onPress={() => void rate(item.id, r)} style={styles.rateBtn}>
                  <Text style={styles.rateText}>{r}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ))}

        <Text style={styles.secHead}>Detected Weak Topics ({weakTopics.length})</Text>
        {weakTopics.map((wt) => (
          <View key={wt.topicKey} style={styles.card}>
            <Text style={styles.itemMeta}>
              {wt.subjectName} • {wt.confidence} CONFIDENCE
            </Text>
            <Text style={styles.itemTitle}>{wt.topicName}</Text>
            <Text style={styles.body}>{wt.reason}</Text>
            <Text style={styles.action}>{wt.recommendedAction}</Text>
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
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: BRAND_COLORS.navySecondary, alignItems: 'center', justifyContent: 'center' },
  title: { color: '#FFF', fontSize: 19, fontWeight: '800' },
  sub: { color: BRAND_COLORS.lightBlue, fontSize: 12 },
  secHead: { color: '#FFF', fontSize: 15, fontWeight: '800', marginTop: 6 },
  card: { backgroundColor: BRAND_COLORS.navySecondary, borderRadius: 14, padding: 14, gap: 6 },
  itemMeta: { color: BRAND_COLORS.electricBlue, fontSize: 10, fontWeight: '800' },
  itemTitle: { color: '#FFF', fontSize: 14, fontWeight: '700' },
  body: { color: BRAND_COLORS.lightBlue, fontSize: 12 },
  action: { color: '#6EE7B7', fontSize: 12 },
  btnRow: { flexDirection: 'row', gap: 6, marginTop: 4 },
  rateBtn: { flex: 1, backgroundColor: BRAND_COLORS.navyPrimary, borderRadius: 8, paddingVertical: 8, alignItems: 'center' },
  rateText: { color: '#FFF', fontSize: 10, fontWeight: '700' },
});
