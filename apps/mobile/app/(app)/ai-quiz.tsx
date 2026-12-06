import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type AIQuizQuestionType,
  type GeneratedQuizDTO,
} from '@universal-ai-learning/shared';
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
import { mobileAiApi } from '../../src/lib/aiApi';
import { MobileApiError } from '../../src/lib/apiClient';
import { mobileStudyTrackerApi } from '../../src/lib/studyTrackerApi';

export default function MobileAiQuizScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ resourceId?: string; qType?: string }>();
  const [quizzes, setQuizzes] = useState<GeneratedQuizDTO[]>([]);
  const [activeQuiz, setActiveQuiz] = useState<GeneratedQuizDTO | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [topicPrompt, setTopicPrompt] = useState('');
  const [qType, setQType] = useState<AIQuizQuestionType>(
    () => (params.qType as AIQuizQuestionType) || 'MIXED',
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    try {
      const list = await mobileAiApi.listQuizzes();
      setQuizzes(list);
      if (list.length > 0 && !activeQuiz) setActiveQuiz(list[0]);
    } catch {
      // ignore initial error
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function handleGenerate() {
    if (!topicPrompt.trim() && !params.resourceId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await mobileAiApi.generateQuiz({
        resourceId: params.resourceId || null,
        topicPrompt: topicPrompt.trim() || undefined,
        questionType: qType,
        questionCount: 5,
      });
      setActiveQuiz(res.quiz);
      setAnswers({});
      setTopicPrompt('');
      await refresh();
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Quiz generation failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit() {
    if (!activeQuiz) return;
    setLoading(true);
    try {
      const payload = (activeQuiz.questions ?? []).map((q) => ({
        questionId: q.id,
        answer: answers[q.id] ?? '',
      }));
      const res = await mobileAiApi.submitQuiz(activeQuiz.id, payload);
      setActiveQuiz(res.quiz);
      const graded = res.quiz.questions ?? [];
      const correctCount = graded.filter((q) => q.isCorrect).length;
      const mistakes = graded
        .filter((q) => q.isCorrect === false)
        .map((q) => ({
          question: q.stem,
          yourAnswer: q.userAnswer ?? 'Skipped',
          correctAnswer: q.correctAnswer ?? '',
          explanation: q.explanation ?? null,
        }));
      await mobileStudyTrackerApi.recordActivity({
        minutes: Math.max(10, graded.length * 2),
        topic: res.quiz.title,
      });
      if (mistakes.length > 0) {
        await mobileStudyTrackerApi.addMistakes(
          mistakes.map((m) => ({
            topic: res.quiz.title,
            prompt: m.question,
            yourAnswer: m.yourAnswer,
            correctAnswer: m.correctAnswer,
            explanation: m.explanation,
          })),
        );
      }
      await refresh();
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Submission failed.');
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
            <Text style={styles.title}>AI Practice Quiz</Text>
            <Text style={styles.sub}>Tagged AI-Generated Practice (Never Official PYQs)</Text>
          </View>
        </View>

        <View style={styles.card}>
          <TextInput
            value={topicPrompt}
            onChangeText={setTopicPrompt}
            placeholder="Topic for AI practice quiz..."
            placeholderTextColor="#7A94C9"
            style={styles.input}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {(['MIXED', 'MCQ_SINGLE', 'ASSERTION_REASON', 'TRUE_FALSE', 'NUMERICAL', 'CODING'] as AIQuizQuestionType[]).map((t) => (
              <Pressable
                key={t}
                onPress={() => setQType(t)}
                style={[styles.pill, qType === t && styles.pillActive]}
              >
                <Text style={styles.pillText}>{t.replace('_', ' ')}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <Pressable
            onPress={() => void handleGenerate()}
            disabled={loading || (!topicPrompt.trim() && !params.resourceId)}
            style={styles.primaryBtn}
          >
            {loading ? <ActivityIndicator color="#FFF" size="small" /> : <Text style={styles.primaryText}>Generate Quiz</Text>}
          </Pressable>
        </View>

        {error && <Text style={styles.errorText}>{error}</Text>}

        {quizzes.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {quizzes.map((q) => (
              <Pressable
                key={q.id}
                onPress={() => setActiveQuiz(q)}
                style={[styles.pill, activeQuiz?.id === q.id && styles.pillActive]}
              >
                <Text style={styles.pillText}>{q.title}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

        {activeQuiz && (
          <View style={styles.card}>
            <Text style={styles.badge}>AI-GENERATED PRACTICE</Text>
            <Text style={styles.quizTitle}>{activeQuiz.title}</Text>
            {activeQuiz.lastScore !== null && (
              <Text style={styles.scoreText}>Last Score: {activeQuiz.lastScore}%</Text>
            )}
            {(activeQuiz.questions ?? []).map((q, idx) => (
              <View key={q.id} style={styles.qBox}>
                <Text style={styles.qMeta}>
                  Q{idx + 1} • {q.questionType}
                </Text>
                <StudentText text={q.stem} style={styles.qStem} />
                {q.options ? (
                  q.options.map((opt) => (
                    <Pressable
                      key={opt.key}
                      onPress={() => setAnswers((prev) => ({ ...prev, [q.id]: opt.key }))}
                      style={[
                        styles.optBtn,
                        answers[q.id] === opt.key && styles.optActive,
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
                    placeholder="Type answer..."
                    placeholderTextColor="#7A94C9"
                    style={styles.input}
                  />
                )}
                {activeQuiz.completedAt && (
                  <StudentText
                    text={`Answer: ${q.correctAnswer} — ${q.explanation}`}
                    style={styles.explainText}
                  />
                )}
              </View>
            ))}

            <Pressable onPress={() => void handleSubmit()} style={styles.primaryBtn}>
              <Text style={styles.primaryText}>Submit Answers</Text>
            </Pressable>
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
  input: { backgroundColor: BRAND_COLORS.navyPrimary, color: '#FFF', borderRadius: 12, padding: 12 },
  row: { gap: 8 },
  pill: { backgroundColor: BRAND_COLORS.navyPrimary, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  pillActive: { backgroundColor: BRAND_COLORS.electricBlue },
  pillText: { color: '#FFF', fontSize: 11, fontWeight: '600' },
  primaryBtn: { backgroundColor: BRAND_COLORS.electricBlue, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  primaryText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
  errorText: { color: '#FCA5A5', fontSize: 12 },
  badge: { color: '#93C5FD', fontSize: 10, fontWeight: '800' },
  quizTitle: { color: '#FFF', fontSize: 16, fontWeight: '800' },
  scoreText: { color: '#6EE7B7', fontSize: 14, fontWeight: '700' },
  qBox: { backgroundColor: BRAND_COLORS.navyPrimary, borderRadius: 12, padding: 12, gap: 8 },
  qMeta: { color: BRAND_COLORS.electricBlue, fontSize: 11, fontWeight: '700' },
  qStem: { color: '#FFF', fontSize: 13 },
  optBtn: { borderRadius: 10, borderWidth: 1, borderColor: 'rgba(197,215,255,0.25)', padding: 10 },
  optActive: { borderColor: BRAND_COLORS.electricBlue, backgroundColor: 'rgba(59,130,246,0.2)' },
  optText: { color: '#FFF', fontSize: 12 },
  explainText: { color: BRAND_COLORS.lightBlue, fontSize: 12 },
});
