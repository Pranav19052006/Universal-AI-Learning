import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type GeneratedQuizDTO,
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
import { mobileAiApi } from '../../src/lib/aiApi';
import { MobileApiError } from '../../src/lib/apiClient';
import {
  mobileStudyTrackerApi,
  type MobileServerStudyTrackerSnapshot,
} from '../../src/lib/studyTrackerApi';

export default function MobileWeeklyTestScreen() {
  const router = useRouter();
  const [snap, setSnap] = useState<MobileServerStudyTrackerSnapshot | null>(null);
  const [customTopics, setCustomTopics] = useState('');
  const [quiz, setQuiz] = useState<GeneratedQuizDTO | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void mobileStudyTrackerApi
      .fetchSnapshot()
      .then((s) => setSnap(s))
      .catch((err) =>
        setError(
          err instanceof MobileApiError
            ? err.message
            : 'Unable to load weekly topics from backend.',
        ),
      );
  }, []);

  async function handleGenerateWeeklyTest() {
    setError(null);
    setLoading(true);
    try {
      const manual = customTopics
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const topics = Array.from(
        new Set([...(snap?.studiedTopicsLast7Days ?? []), ...manual]),
      );
      if (topics.length === 0) {
        setError(
          'No studied topics found in the past 7 days. Add topics separated by commas or log a lecture first.',
        );
        setLoading(false);
        return;
      }

      const res = await mobileAiApi.prepareWeeklyTest({
        studiedTopics: topics,
        weakTopics: snap?.weakTopics ?? [],
        questionCount: 8,
      });
      setQuiz(res.quiz);
      setAnswers({});
    } catch (err) {
      setError(
        err instanceof MobileApiError
          ? err.message
          : 'Unable to prepare weekly test.',
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmitWeeklyTest() {
    if (!quiz) return;
    setLoading(true);
    setError(null);
    try {
      const payload = (quiz.questions ?? []).map((q) => ({
        questionId: q.id,
        answer: answers[q.id] ?? '',
      }));
      const res = await mobileAiApi.submitQuiz(quiz.id, payload);
      setQuiz(res.quiz);

      const graded = res.quiz.questions ?? [];
      const correctCount = graded.filter((q) => q.isCorrect).length;
      const accuracyPercent =
        graded.length > 0 ? Math.round((correctCount / graded.length) * 100) : 0;

      const mistakes = graded
        .filter((q) => q.isCorrect === false)
        .map((q) => ({
          topic: snap?.studiedTopicsLast7Days[0] ?? 'Weekly Review',
          subject: 'Weekly Review',
          prompt: q.stem,
          yourAnswer: q.userAnswer ?? 'Skipped',
          correctAnswer: q.correctAnswer ?? '',
          explanation: q.explanation ?? null,
        }));

      if (mistakes.length > 0) {
        await mobileStudyTrackerApi.addMistakes(mistakes);
      }

      const next = await mobileStudyTrackerApi.recordWeeklyTestResult({
        title: res.quiz.title,
        weekStartDate: new Date(Date.now() - 7 * 86400000)
          .toISOString()
          .slice(0, 10),
        topicsTested:
          (snap?.studiedTopicsLast7Days ?? []).length > 0
            ? snap!.studiedTopicsLast7Days
            : ['Weekly Review'],
        weakTopics: accuracyPercent < 70 ? snap?.weakTopics ?? [] : [],
        totalQuestions: graded.length,
        correctCount,
        accuracyPercent,
      });
      setSnap(next);
    } catch (err) {
      setError(
        err instanceof MobileApiError
          ? err.message
          : 'Unable to save your weekly test results right now.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color="#FFF" />
        </Pressable>
        <View style={styles.flex}>
          <Text style={styles.title}>7-Day Automatic Weekly Test</Text>
          <Text style={styles.sub}>Built from your studied lectures &amp; mistakes</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Last 7 Days Topic Pool</Text>
          <Text style={styles.body}>
            Studied Topics:{' '}
            {(snap?.studiedTopicsLast7Days.length ?? 0) > 0
              ? snap!.studiedTopicsLast7Days.join(', ')
              : 'None logged yet'}
          </Text>
          <Text style={[styles.body, { marginTop: 4 }]}>
            Weak / Priority Topics:{' '}
            {(snap?.weakTopics.length ?? 0) > 0
              ? snap!.weakTopics.join(', ')
              : 'None flagged yet'}
          </Text>

          <Text style={styles.label}>Optional Extra Topics (comma-separated)</Text>
          <TextInput
            value={customTopics}
            onChangeText={setCustomTopics}
            placeholder="e.g., Electrostatics, Organic Mechanisms"
            placeholderTextColor="#94A3B8"
            style={styles.input}
          />
          <Pressable
            onPress={() => void handleGenerateWeeklyTest()}
            disabled={loading}
            style={styles.primaryBtn}
          >
            {loading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.btnText}>Generate This Week&apos;s Test</Text>
            )}
          </Pressable>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {quiz ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{quiz.title}</Text>
            {(quiz.questions ?? []).map((q, idx) => (
              <View key={q.id} style={styles.qBlock}>
                <StudentText text={`Q${idx + 1}. ${q.stem}`} style={styles.qPrompt} />
                {Array.isArray(q.options) && q.options.length > 0 ? (
                  q.options.map((opt) => (
                    <Pressable
                      key={opt.key}
                      onPress={() => setAnswers((p) => ({ ...p, [q.id]: opt.key }))}
                      style={[
                        styles.optBtn,
                        answers[q.id] === opt.key && styles.optSelected,
                      ]}
                    >
                      <StudentText
                        text={`${opt.key}. ${opt.text}`}
                        style={styles.optText}
                        inline
                      />
                    </Pressable>
                  ))
                ) : (
                  <TextInput
                    value={answers[q.id] ?? ''}
                    onChangeText={(txt) => setAnswers((p) => ({ ...p, [q.id]: txt }))}
                    placeholder="Type your answer..."
                    placeholderTextColor="#94A3B8"
                    style={styles.input}
                  />
                )}
                {quiz.completedAt ? (
                  <Text
                    style={{
                      color: q.isCorrect ? '#86EFAC' : '#FCA5A5',
                      fontSize: 12,
                      marginTop: 4,
                    }}
                  >
                    {q.isCorrect
                      ? 'Correct'
                      : `Incorrect • Correct: ${q.correctAnswer ?? ''}`}
                  </Text>
                ) : null}
              </View>
            ))}

            {!quiz.completedAt ? (
              <Pressable
                onPress={() => void handleSubmitWeeklyTest()}
                disabled={loading}
                style={styles.primaryBtn}
              >
                <Text style={styles.btnText}>Submit &amp; Save Results</Text>
              </Pressable>
            ) : (
              <View style={styles.resultBanner}>
                <Text style={styles.resultTitle}>
                  Weekly Score: {quiz.lastScore ?? 0}% ({quiz.questionCount} questions)
                </Text>
                <Text style={styles.body}>
                  Mistakes automatically saved to your Mistake Notebook.
                </Text>
              </View>
            )}
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Past Weekly Test Scores</Text>
          {(snap?.weeklyTestResults.length ?? 0) === 0 ? (
            <Text style={styles.body}>No weekly tests completed yet.</Text>
          ) : (
            snap!.weeklyTestResults.slice(0, 6).map((w) => (
              <View key={w.id} style={styles.historyRow}>
                <Text style={styles.qPrompt}>
                  {w.correctCount}/{w.totalQuestions} ({w.accuracyPercent}%)
                </Text>
                <Text style={styles.body}>
                  {w.takenAt.slice(0, 10)} • Topics: {w.topicsTested.join(', ')}
                </Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BRAND_COLORS.navyPrimary },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: BRAND_COLORS.navySecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: '#FFF', fontSize: 19, fontWeight: '800' },
  sub: { color: BRAND_COLORS.lightBlue, fontSize: 12 },
  scroll: { padding: 16, paddingBottom: 40 },
  card: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1E3A8A',
    marginBottom: 14,
  },
  sectionTitle: { color: '#FFF', fontSize: 15, fontWeight: '700', marginBottom: 8 },
  label: { color: BRAND_COLORS.lightBlue, fontSize: 12, marginTop: 10, marginBottom: 6 },
  body: { color: BRAND_COLORS.lightBlue, fontSize: 12, lineHeight: 17 },
  input: {
    backgroundColor: BRAND_COLORS.navyPrimary,
    borderWidth: 1,
    borderColor: '#334E8C',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#FFF',
    marginBottom: 10,
  },
  primaryBtn: {
    backgroundColor: BRAND_COLORS.electricBlue,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  btnText: { color: '#FFF', fontWeight: '700', fontSize: 13 },
  qBlock: {
    borderTopWidth: 1,
    borderTopColor: '#1E3A8A',
    paddingTop: 12,
    marginBottom: 14,
  },
  qPrompt: { color: '#FFF', fontSize: 13, fontWeight: '700', marginBottom: 8 },
  optBtn: {
    backgroundColor: BRAND_COLORS.navyPrimary,
    borderWidth: 1,
    borderColor: '#334E8C',
    borderRadius: 10,
    padding: 10,
    marginBottom: 6,
  },
  optSelected: { borderColor: BRAND_COLORS.electricBlue, backgroundColor: '#1E3A8A' },
  optText: { color: '#FFF', fontSize: 12 },
  resultBanner: {
    backgroundColor: '#052E16',
    borderRadius: 12,
    padding: 12,
  },
  resultTitle: { color: '#86EFAC', fontSize: 15, fontWeight: '800', marginBottom: 4 },
  historyRow: {
    borderTopWidth: 1,
    borderTopColor: '#1E3A8A',
    paddingTop: 8,
    marginTop: 8,
  },
  errorBox: {
    backgroundColor: '#450A0A',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  errorText: { color: '#FECACA', fontSize: 12 },
});
