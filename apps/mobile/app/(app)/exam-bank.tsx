import { Ionicons } from '@expo/vector-icons';
import { BRAND_COLORS, type QuestionDTO } from '@universal-ai-learning/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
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
import { mobileExamApi } from '../../src/lib/examApi';

export default function MobileQuestionBankScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string }>();
  const [isPyqOnly, setIsPyqOnly] = useState(params.mode === 'PYQ');
  const [search, setSearch] = useState('');
  const [questions, setQuestions] = useState<QuestionDTO[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const list = await mobileExamApi.listQuestions({
        isPyq: isPyqOnly ? true : undefined,
        search: search.trim() || undefined,
      });
      setQuestions(list);
    } catch {
      setQuestions([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [isPyqOnly]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color="#FFF" />
          </Pressable>
          <View style={styles.flex}>
            <Text style={styles.title}>
              {isPyqOnly ? 'PYQ Explorer' : 'Universal Question Bank'}
            </Text>
            <Text style={styles.sub}>Verified PYQs, imported &amp; AI practice labels</Text>
          </View>
        </View>

        <View style={styles.filterRow}>
          <Pressable
            onPress={() => setIsPyqOnly(false)}
            style={[styles.pill, !isPyqOnly && styles.pillActive]}
          >
            <Text style={styles.pillText}>All Questions</Text>
          </Pressable>
          <Pressable
            onPress={() => setIsPyqOnly(true)}
            style={[styles.pill, isPyqOnly && styles.pillActive]}
          >
            <Text style={styles.pillText}>PYQs Only</Text>
          </Pressable>
        </View>

        <View style={styles.searchRow}>
          <TextInput
            value={search}
            onChangeText={setSearch}
            onSubmitEditing={() => void load()}
            placeholder="Search stems or exam names..."
            placeholderTextColor="#7A94C9"
            style={styles.input}
          />
          <Pressable onPress={() => void load()} style={styles.searchBtn}>
            <Ionicons name="search" size={18} color="#FFF" />
          </Pressable>
        </View>

        {loading ? (
          <ActivityIndicator color={BRAND_COLORS.electricBlue} />
        ) : questions.length === 0 ? (
          <Text style={styles.empty}>No matching questions found.</Text>
        ) : (
          questions.map((q) => (
            <View key={q.id} style={styles.card}>
              <Text style={styles.badge}>
                {q.verificationStatus} • {q.questionType}
                {q.isPyq && q.pyqYear ? ` • ${q.pyqYear}` : ''}
              </Text>
              <StudentText text={q.stemMarkdown} style={styles.stem} />
              <StudentText
                text={`Answer Key: ${q.correctAnswerKey}`}
                style={styles.key}
                inline
              />
              {q.explanationMarkdown ? (
                <StudentText text={q.explanationMarkdown} style={styles.explain} />
              ) : null}
            </View>
          ))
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
  filterRow: { flexDirection: 'row', gap: 8 },
  pill: { backgroundColor: BRAND_COLORS.navySecondary, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  pillActive: { backgroundColor: BRAND_COLORS.electricBlue },
  pillText: { color: '#FFF', fontSize: 12, fontWeight: '600' },
  searchRow: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, backgroundColor: BRAND_COLORS.navySecondary, color: '#FFF', borderRadius: 12, padding: 12 },
  searchBtn: { width: 44, borderRadius: 12, backgroundColor: BRAND_COLORS.electricBlue, alignItems: 'center', justifyContent: 'center' },
  empty: { color: BRAND_COLORS.lightBlue, fontSize: 13 },
  card: { backgroundColor: BRAND_COLORS.navySecondary, borderRadius: 14, padding: 14, gap: 6 },
  badge: { color: '#93C5FD', fontSize: 10, fontWeight: '800' },
  stem: { color: '#FFF', fontSize: 14 },
  key: { color: '#6EE7B7', fontSize: 12, fontWeight: '700' },
  explain: { color: BRAND_COLORS.lightBlue, fontSize: 12 },
});
