import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type DailyPracticeSetDTO,
  type DppKind,
} from '@universal-ai-learning/shared';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StudentText } from '../../src/components/StudentText';
import { MobileApiError } from '../../src/lib/apiClient';
import { mobileExamApi } from '../../src/lib/examApi';

export default function MobileDppScreen() {
  const router = useRouter();
  const [dpps, setDpps] = useState<DailyPracticeSetDTO[]>([]);
  const [active, setActive] = useState<DailyPracticeSetDTO | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [dppKind, setDppKind] = useState<DppKind>('DAILY');
  const [topicPrompt, setTopicPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    try {
      const r = await mobileExamApi.listDpps();
      setDpps(r.dpps);
      if (r.dpps.length > 0 && !active) setActive(r.dpps[0]);
    } catch {
      // ignore initial error
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function handleGenerate(useAi: boolean) {
    setLoading(true);
    setError(null);
    try {
      const res = await mobileExamApi.generateDpp({
        dppKind,
        topicPrompt: topicPrompt.trim() || undefined,
        questionCount: 5,
        useAiGeneration: useAi,
      });
      setActive(res.dpp);
      setAnswers({});
      setTopicPrompt('');
      await refresh();
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Unable to generate DPP.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit() {
    if (!active) return;
    setLoading(true);
    try {
      const payload = (active.items ?? []).map((item) => ({
        questionId: item.question.id,
        answer: answers[item.question.id] ?? '',
      }));
      const res = await mobileExamApi.submitDpp(active.id, payload);
      setActive(res.dpp);
      await refresh();
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'DPP submission failed.');
    } finally {
      setLoading(false);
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
            <Text style={styles.title}>Daily Practice Papers (DPP)</Text>
            <Text style={styles.sub}>Daily, chapter, weak-topic &amp; AI drills</Text>
          </View>
        </View>

        <View style={styles.card}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {(['DAILY', 'CHAPTER_WISE', 'WEAK_TOPIC', 'REVISION'] as DppKind[]).map((k) => (
              <Pressable
                key={k}
                onPress={() => setDppKind(k)}
                style={[styles.pill, dppKind === k && styles.pillActive]}
              >
                <Text style={styles.pillText}>{k.replace('_', ' ')}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <TextInput
            value={topicPrompt}
            onChangeText={setTopicPrompt}
            placeholder="Topic focus (optional)..."
            placeholderTextColor="#7A94C9"
            style={styles.input}
          />
          <View style={styles.btnRow}>
            <Pressable onPress={() => void handleGenerate(false)} style={styles.secBtn}>
              <Text style={styles.btnText}>From Bank</Text>
            </Pressable>
            <Pressable onPress={() => void handleGenerate(true)} style={styles.priBtn}>
              {loading ? <ActivityIndicator color="#FFF" size="small" /> : <Text style={styles.btnText}>AI Generate</Text>}
            </Pressable>
          </View>
        </View>

        {error && <Text style={styles.errorText}>{error}</Text>}

        {dpps.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {dpps.map((d) => (
              <Pressable
                key={d.id}
                onPress={() => setActive(d)}
                style={[styles.pill, active?.id === d.id && styles.pillActive]}
              >
                <Text style={styles.pillText}>{d.title}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

        {active && (
          <View style={styles.card}>
            <Text style={styles.dppTitle}>{active.title}</Text>
            {active.score !== null && (
              <Text style={styles.score}>
                Score: {active.score}/{active.maxScore} ({active.accuracyPercent}%)
              </Text>
            )}
            {(active.items ?? []).map((item, idx) => (
              <View key={item.id} style={styles.qBox}>
                <Text style={styles.qMeta}>Q{idx + 1} • {item.question.questionType}</Text>
                <StudentText text={item.question.stemMarkdown} style={styles.qStem} />
                {item.question.options.map((o) => (
                  <Pressable
                    key={o.optionKey}
                    disabled={active.status === 'COMPLETED'}
                    onPress={() =>
                      setAnswers((p) => ({ ...p, [item.question.id]: o.optionKey }))
                    }
                    style={[
                      styles.optBtn,
                      answers[item.question.id] === o.optionKey && styles.optActive,
                    ]}
                  >
                    <StudentText
                      text={`${o.optionKey}. ${o.optionText}`}
                      style={styles.optText}
                      inline
                    />
                  </Pressable>
                ))}
                {active.status === 'COMPLETED' && (
                  <StudentText
                    text={`${item.isCorrect ? 'Correct' : 'Incorrect'} • Key: ${item.question.correctAnswerKey}${item.question.explanationMarkdown ? `\n${item.question.explanationMarkdown}` : ''}`}
                    style={styles.explain}
                  />
                )}
              </View>
            ))}

            {active.status === 'IN_PROGRESS' && (
              <Pressable onPress={() => void handleSubmit()} style={styles.priBtn}>
                <Text style={styles.btnText}>Submit DPP</Text>
              </Pressable>
            )}
          </View>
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
  card: { backgroundColor: BRAND_COLORS.navySecondary, borderRadius: 16, padding: 14, gap: 10 },
  row: { gap: 8 },
  pill: { backgroundColor: BRAND_COLORS.navyPrimary, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  pillActive: { backgroundColor: BRAND_COLORS.electricBlue },
  pillText: { color: '#FFF', fontSize: 11, fontWeight: '600' },
  input: { backgroundColor: BRAND_COLORS.navyPrimary, color: '#FFF', borderRadius: 12, padding: 12 },
  btnRow: { flexDirection: 'row', gap: 8 },
  secBtn: { flex: 1, backgroundColor: BRAND_COLORS.navyPrimary, borderRadius: 12, paddingVertical: 11, alignItems: 'center' },
  priBtn: { flex: 1, backgroundColor: BRAND_COLORS.electricBlue, borderRadius: 12, paddingVertical: 11, alignItems: 'center' },
  btnText: { color: '#FFF', fontWeight: '700', fontSize: 13 },
  errorText: { color: '#FCA5A5', fontSize: 12 },
  dppTitle: { color: '#FFF', fontSize: 16, fontWeight: '800' },
  score: { color: '#6EE7B7', fontSize: 14, fontWeight: '700' },
  qBox: { backgroundColor: BRAND_COLORS.navyPrimary, borderRadius: 12, padding: 12, gap: 8 },
  qMeta: { color: BRAND_COLORS.electricBlue, fontSize: 11, fontWeight: '700' },
  qStem: { color: '#FFF', fontSize: 13 },
  optBtn: { borderRadius: 10, borderWidth: 1, borderColor: 'rgba(197,215,255,0.2)', padding: 9 },
  optActive: { borderColor: BRAND_COLORS.electricBlue, backgroundColor: 'rgba(59,130,246,0.2)' },
  optText: { color: '#FFF', fontSize: 12 },
  explain: { color: BRAND_COLORS.lightBlue, fontSize: 12 },
});
