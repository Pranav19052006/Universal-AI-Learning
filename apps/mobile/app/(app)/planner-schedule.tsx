import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type AdaptiveRescheduleProposalDTO,
  type StudyPlanDTO,
} from '@universal-ai-learning/shared';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { mobilePlannerApi } from '../../src/lib/plannerApi';

export default function MobilePlannerScheduleScreen() {
  const router = useRouter();
  const [plans, setPlans] = useState<StudyPlanDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    try {
      const res = await mobilePlannerApi.listPlans();
      setPlans(res.plans);
    } catch {
      // ignore initial failure
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function handleGenerate(planKind: 'DAILY' | 'WEEKLY') {
    setLoading(true);
    setError(null);
    try {
      await mobilePlannerApi.generatePlan({
        planKind,
        daysCount: planKind === 'DAILY' ? 1 : 7,
      });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate schedule.');
    } finally {
      setLoading(false);
    }
  }

  async function handleAdapt(planId: string) {
    try {
      const res = await mobilePlannerApi.adaptPlan(planId, false);
      const proposal: AdaptiveRescheduleProposalDTO = res.proposal;
      if (!proposal.requiresConfirmation) {
        Alert.alert('Schedule Up to Date', proposal.reasonSummary);
        return;
      }
      Alert.alert(
        'Confirm Schedule Adjustment',
        `${proposal.reasonSummary} (${proposal.proposedChanges.length} task(s))`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Confirm',
            onPress: async () => {
              await mobilePlannerApi.adaptPlan(planId, true);
              await refresh();
            },
          },
        ],
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Adaptation check failed.');
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color="#FFF" />
          </Pressable>
          <View style={styles.flex}>
            <Text style={styles.title}>Daily &amp; Weekly Schedule</Text>
            <Text style={styles.sub}>Task completion &amp; adaptive rescheduling</Text>
          </View>
        </View>

        <View style={styles.row}>
          <Pressable onPress={() => void handleGenerate('DAILY')} style={styles.priBtn}>
            <Text style={styles.btnText}>New Daily Plan</Text>
          </Pressable>
          <Pressable onPress={() => void handleGenerate('WEEKLY')} style={styles.priBtn}>
            {loading ? <ActivityIndicator color="#FFF" size="small" /> : <Text style={styles.btnText}>New Weekly Plan</Text>}
          </Pressable>
        </View>

        {error && <Text style={styles.error}>{error}</Text>}

        {plans.map((plan) => (
          <View key={plan.id} style={styles.card}>
            <View style={styles.planTop}>
              <Text style={styles.planTitle}>{plan.title}</Text>
              <Pressable onPress={() => void handleAdapt(plan.id)} style={styles.adaptBtn}>
                <Text style={styles.adaptText}>Adapt Missed</Text>
              </Pressable>
            </View>
            {plan.tasks.slice(0, 12).map((t) => (
              <View key={t.id} style={styles.taskRow}>
                <View style={styles.flex}>
                  <Text style={styles.taskTitle}>{t.topicTitle}</Text>
                  <Text style={styles.taskMeta}>
                    {t.scheduledDate} • {t.subjectName} • {t.estimatedMinutes}m
                  </Text>
                </View>
                <Pressable
                  onPress={async () => {
                    await mobilePlannerApi.updateTask(
                      t.id,
                      t.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED',
                    );
                    await refresh();
                  }}
                  style={[styles.statusBtn, t.status === 'COMPLETED' && styles.doneBtn]}
                >
                  <Text style={styles.statusText}>{t.status}</Text>
                </Pressable>
              </View>
            ))}
          </View>
        ))}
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
  row: { flexDirection: 'row', gap: 8 },
  priBtn: { flex: 1, backgroundColor: BRAND_COLORS.electricBlue, borderRadius: 12, paddingVertical: 11, alignItems: 'center' },
  btnText: { color: '#FFF', fontWeight: '700', fontSize: 13 },
  error: { color: '#FCA5A5', fontSize: 12 },
  card: { backgroundColor: BRAND_COLORS.navySecondary, borderRadius: 16, padding: 14, gap: 10 },
  planTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  planTitle: { color: '#FFF', fontSize: 15, fontWeight: '800', flex: 1 },
  adaptBtn: { borderWidth: 1, borderColor: BRAND_COLORS.electricBlue, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  adaptText: { color: BRAND_COLORS.lightBlue, fontSize: 11, fontWeight: '700' },
  taskRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: BRAND_COLORS.navyPrimary, borderRadius: 10, padding: 10 },
  taskTitle: { color: '#FFF', fontSize: 13, fontWeight: '600' },
  taskMeta: { color: BRAND_COLORS.lightBlue, fontSize: 11 },
  statusBtn: { borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6, backgroundColor: BRAND_COLORS.navySecondary },
  doneBtn: { backgroundColor: '#059669' },
  statusText: { color: '#FFF', fontSize: 10, fontWeight: '700' },
});
