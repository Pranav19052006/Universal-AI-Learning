import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type QuestionDTO,
  type TestAttemptDTO,
} from '@universal-ai-learning/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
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

type Stage = 'INSTRUCTIONS' | 'ACTIVE' | 'RESULTS';

export default function MobileExamRunnerScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    mode?: 'DPP' | 'CHAPTER' | 'PYQ' | 'MOCK';
    examId?: string;
    mockTestId?: string;
    examName?: string;
  }>();

  const [stage, setStage] = useState<Stage>('INSTRUCTIONS');
  const [attempt, setAttempt] = useState<TestAttemptDTO | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [marked, setMarked] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (stage !== 'ACTIVE' || secondsLeft === null || !attempt) return;
    if (secondsLeft <= 0) {
      void handleSubmit(true);
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((s) => (s !== null ? Math.max(0, s - 1) : null));
    }, 1000);
    return () => clearInterval(timer);
  }, [stage, secondsLeft, attempt?.id]);

  async function handleStartSession() {
    setLoading(true);
    setError(null);
    try {
      const res = await mobileExamApi.startAttempt({
        mockTestId: params.mockTestId ?? null,
        examId: params.examId ?? null,
        mode: params.mode ?? 'MOCK',
        title: params.examName ? `${params.examName} (${params.mode ?? 'MOCK'})` : undefined,
      });
      setAttempt(res.attempt);
      const diff = Math.max(
        0,
        Math.floor((new Date(res.attempt.endsAt).getTime() - Date.now()) / 1000),
      );
      setSecondsLeft(diff);
      setStage('ACTIVE');
    } catch (err) {
      setError(
        err instanceof MobileApiError ? err.message : 'Unable to start exam session.',
      );
    } finally {
      setLoading(false);
    }
  }

  async function persistAnswer(questionId: string, selectedAnswer: string | null, isMarked: boolean) {
    if (!attempt) return;
    try {
      const res = await mobileExamApi.saveResponse(attempt.id, {
        questionId,
        selectedAnswer,
        isMarkedForReview: isMarked,
      });
      if (res.autoSubmittedAttempt) {
        setAttempt(res.autoSubmittedAttempt);
        setStage('RESULTS');
      }
    } catch {
      // keep local response
    }
  }

  async function handleSubmit(forceAutoSubmit = false) {
    if (!attempt || loading) return;
    setConfirmOpen(false);
    setLoading(true);
    try {
      const payload = (attempt.questions ?? []).map((q) => ({
        questionId: q.id,
        selectedAnswer: answers[q.id] ?? null,
        isMarkedForReview: Boolean(marked[q.id]),
      }));
      const res = await mobileExamApi.submitAttempt(attempt.id, {
        forceAutoSubmit,
        responses: payload,
      });
      setAttempt(res.attempt);
      setStage('RESULTS');
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Submission failed.');
    } finally {
      setLoading(false);
    }
  }

  const questions: QuestionDTO[] = attempt?.questions ?? [];
  const activeQ = questions[currentIndex];
  const mins = secondsLeft !== null ? Math.floor(secondsLeft / 60) : 0;
  const secs = secondsLeft !== null ? secondsLeft % 60 : 0;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#FFF" />
        </Pressable>
        <View style={styles.flex}>
          <Text style={styles.title} numberOfLines={1}>
            {attempt?.title ?? params.examName ?? `${params.mode ?? 'Exam'} Runner`}
          </Text>
          <Text style={styles.subtitle}>
            {stage === 'ACTIVE'
              ? `Remaining: ${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
              : `Stage: ${stage}`}
          </Text>
        </View>
        {stage === 'ACTIVE' && (
          <Pressable onPress={() => setConfirmOpen(true)} style={styles.submitChip}>
            <Text style={styles.submitChipText}>Submit</Text>
          </Pressable>
        )}
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {stage === 'INSTRUCTIONS' && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Examination Instructions</Text>
            <Text style={styles.body}>
              • Server-enforced countdown timer &amp; snapshot marking scheme.{'\n'}
              • Use question palette pills to jump cleanly between items.{'\n'}
              • Flag uncertain questions with Mark for Review and auto-submit on timeout.
            </Text>
            {error && <Text style={styles.errorText}>{error}</Text>}
            <Pressable
              onPress={() => void handleStartSession()}
              disabled={loading}
              style={styles.primaryBtn}
            >
              {loading ? (
                <ActivityIndicator color="#FFF" size="small" />
              ) : (
                <Text style={styles.btnText}>Start Timed Test</Text>
              )}
            </Pressable>
          </View>
        )}

        {stage === 'ACTIVE' && activeQ && (
          <View style={styles.card}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.paletteRow}>
              {questions.map((q, idx) => {
                const answered = Boolean(answers[q.id]?.trim());
                const rev = Boolean(marked[q.id]);
                return (
                  <Pressable
                    key={q.id}
                    onPress={() => setCurrentIndex(idx)}
                    style={[
                      styles.paletteDot,
                      currentIndex === idx && styles.dotCurrent,
                      answered && styles.dotAnswered,
                      rev && styles.dotReview,
                    ]}
                  >
                    <Text style={styles.dotText}>{idx + 1}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={styles.qMeta}>
              Q{currentIndex + 1}/{questions.length} • {activeQ.questionType} • +{activeQ.marks}/-{activeQ.negativeMarks}
            </Text>
            <StudentText text={activeQ.stemMarkdown} style={styles.qStem} />

            {activeQ.options.length > 0 ? (
              activeQ.options.map((opt) => (
                <Pressable
                  key={opt.optionKey}
                  onPress={() => {
                    setAnswers((p) => ({ ...p, [activeQ.id]: opt.optionKey }));
                    void persistAnswer(activeQ.id, opt.optionKey, Boolean(marked[activeQ.id]));
                  }}
                  style={[
                    styles.optBtn,
                    answers[activeQ.id] === opt.optionKey && styles.optActive,
                  ]}
                >
                  <StudentText
                    text={`${opt.optionKey}. ${opt.optionText}`}
                    style={styles.optText}
                    inline
                  />
                </Pressable>
              ))
            ) : (
              <TextInput
                value={answers[activeQ.id] ?? ''}
                onChangeText={(txt) => setAnswers((p) => ({ ...p, [activeQ.id]: txt }))}
                placeholder="Type answer..."
                placeholderTextColor="#7A94C9"
                style={styles.input}
                multiline={activeQ.questionType === 'DESCRIPTIVE' || activeQ.questionType === 'CODING'}
              />
            )}

            <View style={styles.navRow}>
              <Pressable
                onPress={() => {
                  const next = !marked[activeQ.id];
                  setMarked((p) => ({ ...p, [activeQ.id]: next }));
                  void persistAnswer(activeQ.id, answers[activeQ.id] ?? null, next);
                }}
                style={styles.secBtn}
              >
                <Text style={styles.btnText}>{marked[activeQ.id] ? 'Unmark' : 'Review'}</Text>
              </Pressable>
              <Pressable
                disabled={currentIndex === 0}
                onPress={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                style={styles.secBtn}
              >
                <Text style={styles.btnText}>Prev</Text>
              </Pressable>
              <Pressable
                disabled={currentIndex >= questions.length - 1}
                onPress={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                style={styles.primaryBtnSmall}
              >
                <Text style={styles.btnText}>Next</Text>
              </Pressable>
            </View>
          </View>
        )}

        {stage === 'RESULTS' && attempt?.resultReport && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Evaluated Result Report</Text>
            <Text style={styles.scoreBig}>
              {attempt.resultReport.totalScore} / {attempt.resultReport.maxScore} (
              {attempt.resultReport.accuracyPercent}% accuracy)
            </Text>
            <Text style={styles.body}>
              Correct: {attempt.resultReport.correctCount} • Incorrect:{' '}
              {attempt.resultReport.incorrectCount} • Unanswered:{' '}
              {attempt.resultReport.unansweredCount}
            </Text>
            {attempt.resultReport.hasAiEstimatedSubjective && (
              <Text style={styles.aiWarn}>
                Includes AI/rubric-estimated subjective score (not officially graded).
              </Text>
            )}
            {(attempt.questions ?? []).map((q, idx) => (
              <View key={q.id} style={styles.solBox}>
                <Text style={styles.qMeta}>
                  Q{idx + 1} • Key: {q.correctAnswerKey}
                </Text>
                <Text style={styles.optText}>{q.stemMarkdown}</Text>
                {q.explanationMarkdown ? (
                  <Text style={styles.explain}>{q.explanationMarkdown}</Text>
                ) : null}
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <Modal visible={confirmOpen} transparent animationType="fade">
        <View style={styles.modalWrap}>
          <View style={styles.modalCard}>
            <Text style={styles.cardTitle}>Submit Examination?</Text>
            <Text style={styles.body}>
              Answered {Object.values(answers).filter((v) => v?.trim()).length} of{' '}
              {questions.length} questions.
            </Text>
            <View style={styles.navRow}>
              <Pressable onPress={() => setConfirmOpen(false)} style={styles.secBtn}>
                <Text style={styles.btnText}>Cancel</Text>
              </Pressable>
              <Pressable onPress={() => void handleSubmit(false)} style={styles.primaryBtnSmall}>
                <Text style={styles.btnText}>Confirm</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BRAND_COLORS.navyPrimary },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
  backBtn: { width: 38, height: 38, borderRadius: 10, backgroundColor: BRAND_COLORS.navySecondary, alignItems: 'center', justifyContent: 'center' },
  title: { color: '#FFF', fontSize: 17, fontWeight: '800' },
  subtitle: { color: BRAND_COLORS.lightBlue, fontSize: 12 },
  submitChip: { backgroundColor: '#059669', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  submitChipText: { color: '#FFF', fontWeight: '700', fontSize: 12 },
  scroll: { padding: 16, gap: 14 },
  card: { backgroundColor: BRAND_COLORS.navySecondary, borderRadius: 16, padding: 16, gap: 12 },
  cardTitle: { color: '#FFF', fontSize: 17, fontWeight: '800' },
  body: { color: BRAND_COLORS.lightBlue, fontSize: 13, lineHeight: 20 },
  errorText: { color: '#FCA5A5', fontSize: 12 },
  primaryBtn: { backgroundColor: BRAND_COLORS.electricBlue, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  primaryBtnSmall: { flex: 1, backgroundColor: BRAND_COLORS.electricBlue, borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  secBtn: { flex: 1, backgroundColor: BRAND_COLORS.navyPrimary, borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  btnText: { color: '#FFF', fontWeight: '700', fontSize: 13 },
  paletteRow: { gap: 8 },
  paletteDot: { width: 34, height: 34, borderRadius: 10, backgroundColor: BRAND_COLORS.navyPrimary, alignItems: 'center', justifyContent: 'center' },
  dotCurrent: { borderWidth: 2, borderColor: '#FFF' },
  dotAnswered: { backgroundColor: '#059669' },
  dotReview: { backgroundColor: '#D97706' },
  dotText: { color: '#FFF', fontSize: 12, fontWeight: '700' },
  qMeta: { color: BRAND_COLORS.electricBlue, fontSize: 11, fontWeight: '700' },
  qStem: { color: '#FFF', fontSize: 14, lineHeight: 20 },
  optBtn: { borderRadius: 12, borderWidth: 1, borderColor: 'rgba(197,215,255,0.25)', padding: 12 },
  optActive: { borderColor: BRAND_COLORS.electricBlue, backgroundColor: 'rgba(59,130,246,0.2)' },
  optText: { color: '#FFF', fontSize: 13 },
  input: { backgroundColor: BRAND_COLORS.navyPrimary, color: '#FFF', borderRadius: 12, padding: 12 },
  navRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  scoreBig: { color: '#6EE7B7', fontSize: 18, fontWeight: '800' },
  aiWarn: { color: '#FDE68A', fontSize: 12 },
  solBox: { backgroundColor: BRAND_COLORS.navyPrimary, borderRadius: 12, padding: 12, gap: 4 },
  explain: { color: BRAND_COLORS.lightBlue, fontSize: 12 },
  modalWrap: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: BRAND_COLORS.navySecondary, borderRadius: 16, padding: 18, gap: 12 },
});
