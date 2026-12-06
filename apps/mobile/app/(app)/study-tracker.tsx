import { Ionicons } from '@expo/vector-icons';
import { BRAND_COLORS } from '@universal-ai-learning/shared';
import { Link, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MobileApiError } from '../../src/lib/apiClient';
import {
  mobileStudyTrackerApi,
  type MobileServerStudyTrackerSnapshot,
} from '../../src/lib/studyTrackerApi';

export default function MobileStudyTrackerScreen() {
  const router = useRouter();
  const [snap, setSnap] = useState<MobileServerStudyTrackerSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [lectureTitle, setLectureTitle] = useState('');
  const [lectureSubject, setLectureSubject] = useState('Physics');
  const [minutesInput, setMinutesInput] = useState('45');
  const [syllabusSubject, setSyllabusSubject] = useState('Physics');
  const [syllabusTopic, setSyllabusTopic] = useState('');
  const [revTopic, setRevTopic] = useState('');
  const [revDate, setRevDate] = useState(() =>
    new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadSnapshot = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await mobileStudyTrackerApi.fetchSnapshot();
      setSnap(data);
    } catch (err) {
      setErrorMsg(
        err instanceof MobileApiError
          ? err.message
          : 'Unable to load your Study Tracker right now.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSnapshot();
  }, [loadSnapshot]);

  async function handleLogLecture() {
    if (!lectureTitle.trim()) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const next = await mobileStudyTrackerApi.recordLectureCompleted({
        title: lectureTitle.trim(),
        topic: lectureTitle.trim(),
        subject: lectureSubject.trim() || 'General',
        minutes: Number(minutesInput) || 45,
      });
      setSnap(next);
      setLectureTitle('');
      setStatusMsg('Saved lecture & study minutes.');
    } catch (err) {
      setErrorMsg(
        err instanceof MobileApiError ? err.message : 'Failed to save lecture.',
      );
    }
  }

  async function handleQuickMinutes() {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const next = await mobileStudyTrackerApi.recordActivity({
        minutes: Number(minutesInput) || 30,
        subject: lectureSubject.trim() || 'General',
        topic: lectureTitle.trim() || 'Self Study',
      });
      setSnap(next);
      setStatusMsg('Study minutes saved.');
    } catch (err) {
      setErrorMsg(
        err instanceof MobileApiError ? err.message : 'Failed to save study minutes.',
      );
    }
  }

  async function handleAddSyllabus() {
    if (!syllabusTopic.trim()) return;
    setErrorMsg(null);
    try {
      const next = await mobileStudyTrackerApi.addSyllabusTopic({
        subject: syllabusSubject.trim() || 'General',
        topic: syllabusTopic.trim(),
      });
      setSnap(next);
      setSyllabusTopic('');
    } catch (err) {
      setErrorMsg(
        err instanceof MobileApiError ? err.message : 'Failed to save syllabus topic.',
      );
    }
  }

  async function handleScheduleRevision() {
    if (!revTopic.trim()) return;
    setErrorMsg(null);
    try {
      const next = await mobileStudyTrackerApi.addRevisionItem({
        topic: revTopic.trim(),
        subject: lectureSubject.trim() || 'General',
        dueDate: revDate,
      });
      setSnap(next);
      setRevTopic('');
    } catch (err) {
      setErrorMsg(
        err instanceof MobileApiError ? err.message : 'Failed to schedule revision.',
      );
    }
  }

  async function handleExportJson() {
    if (!snap) return;
    await Share.share({
      title: 'UNIVERSAL AI LEARNING — Study Progress Backup',
      message: JSON.stringify(snap, null, 2),
    });
  }

  const totalMinutes = (snap?.dailyActivities ?? []).reduce(
    (sum, d) => sum + d.minutesStudied,
    0,
  );
  const unresolvedMistakes = (snap?.mistakeNotebook ?? []).filter((m) => !m.reviewed);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color="#FFF" />
        </Pressable>
        <View style={styles.flex}>
          <Text style={styles.title}>Study Tracker</Text>
          <Text style={styles.sub}>Your study sessions, streaks &amp; revision logs</Text>
        </View>
        <Pressable onPress={() => void handleExportJson()} style={styles.backBtn}>
          <Ionicons name="share-outline" size={18} color="#FFF" />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {loading ? (
          <ActivityIndicator
            color={BRAND_COLORS.electricBlue}
            style={{ marginVertical: 20 }}
          />
        ) : null}

        {errorMsg ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        {statusMsg ? (
          <View style={styles.successBox}>
            <Text style={styles.successText}>{statusMsg}</Text>
          </View>
        ) : null}

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{snap?.currentStreak ?? 0}d</Text>
            <Text style={styles.statLabel}>Current Streak</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>
              {snap?.lecturesCompleted.length ?? 0}
            </Text>
            <Text style={styles.statLabel}>Lectures</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{unresolvedMistakes.length}</Text>
            <Text style={styles.statLabel}>Open Mistakes</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{totalMinutes}m</Text>
            <Text style={styles.statLabel}>Study Time</Text>
          </View>
        </View>

        <Link href={'/(app)/weekly-test' as never} asChild>
          <Pressable style={styles.weeklyCta}>
            <Ionicons name="trophy-outline" size={20} color="#FFF" />
            <View style={styles.flex}>
              <Text style={styles.weeklyTitle}>Automatic 7-Day Weekly Test</Text>
              <Text style={styles.weeklySub}>
                Generates test from topics studied &amp; mistakes logged in past 7 days
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#FFF" />
          </Pressable>
        </Link>

        {/* Log Lecture / Daily Study */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Log Lecture or Daily Study</Text>
          <TextInput
            value={lectureTitle}
            onChangeText={setLectureTitle}
            placeholder="Lecture / Chapter Title"
            placeholderTextColor="#94A3B8"
            style={styles.input}
          />
          <View style={styles.rowGap}>
            <TextInput
              value={lectureSubject}
              onChangeText={setLectureSubject}
              placeholder="Subject"
              placeholderTextColor="#94A3B8"
              style={[styles.input, styles.flex]}
            />
            <TextInput
              value={minutesInput}
              onChangeText={setMinutesInput}
              keyboardType="number-pad"
              placeholder="Mins"
              placeholderTextColor="#94A3B8"
              style={[styles.input, { width: 84 }]}
            />
          </View>
          <View style={styles.rowGap}>
            <Pressable
              onPress={() => void handleLogLecture()}
              style={[styles.primaryBtn, styles.flex]}
            >
              <Text style={styles.btnText}>Log Lecture Done</Text>
            </Pressable>
            <Pressable
              onPress={() => void handleQuickMinutes()}
              style={[styles.darkBtn, styles.flex]}
            >
              <Text style={styles.btnText}>+ Log Minutes</Text>
            </Pressable>
          </View>
        </View>

        {/* Mistake Notebook */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            Mistake Notebook ({unresolvedMistakes.length} unresolved)
          </Text>
          {(snap?.mistakeNotebook.length ?? 0) === 0 ? (
            <Text style={styles.body}>
              Incorrect answers from AI Quizzes and Weekly Tests are saved here automatically.
            </Text>
          ) : (
            snap?.mistakeNotebook.slice(0, 10).map((m) => (
              <View key={m.id} style={styles.itemRow}>
                <View style={styles.flex}>
                  <Text style={styles.itemTitle}>
                    [{m.topic}] {m.prompt}
                  </Text>
                  <Text style={styles.body}>
                    Your answer: {m.yourAnswer} • Correct: {m.correctAnswer}
                  </Text>
                </View>
                <Pressable
                  onPress={() =>
                    void mobileStudyTrackerApi
                      .toggleMistakeReviewed(m.id)
                      .then(setSnap)
                      .catch((err) =>
                        setErrorMsg(err instanceof Error ? err.message : 'Update failed'),
                      )
                  }
                  style={[styles.chipBtn, m.reviewed && styles.chipDone]}
                >
                  <Text style={styles.chipText}>
                    {m.reviewed ? 'Fixed' : 'Mark Fixed'}
                  </Text>
                </Pressable>
              </View>
            ))
          )}
        </View>

        {/* Syllabus Completion */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Syllabus Progress</Text>
          <View style={styles.rowGap}>
            <TextInput
              value={syllabusSubject}
              onChangeText={setSyllabusSubject}
              placeholder="Subject"
              placeholderTextColor="#94A3B8"
              style={[styles.input, { width: 110 }]}
            />
            <TextInput
              value={syllabusTopic}
              onChangeText={setSyllabusTopic}
              placeholder="Syllabus topic"
              placeholderTextColor="#94A3B8"
              style={[styles.input, styles.flex]}
            />
            <Pressable
              onPress={() => void handleAddSyllabus()}
              style={styles.primaryBtn}
            >
              <Text style={styles.btnText}>Add</Text>
            </Pressable>
          </View>
          {(snap?.syllabusCompletion ?? []).slice(0, 12).map((s) => (
            <View key={s.id} style={styles.itemRow}>
              <View style={styles.flex}>
                <Text style={styles.itemTitle}>{s.topic}</Text>
                <Text style={styles.body}>
                  {s.subject} • {s.chapter}
                </Text>
              </View>
              <Pressable
                onPress={() =>
                  void mobileStudyTrackerApi
                    .toggleSyllabusTopic(s.id)
                    .then(setSnap)
                    .catch((err) =>
                      setErrorMsg(err instanceof Error ? err.message : 'Update failed'),
                    )
                }
                style={[styles.chipBtn, s.completed && styles.chipDone]}
              >
                <Text style={styles.chipText}>
                  {s.completed ? 'Done' : 'Pending'}
                </Text>
              </Pressable>
            </View>
          ))}
        </View>

        {/* Revision Schedule */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Revision Schedule</Text>
          <View style={styles.rowGap}>
            <TextInput
              value={revTopic}
              onChangeText={setRevTopic}
              placeholder="Topic to revise"
              placeholderTextColor="#94A3B8"
              style={[styles.input, styles.flex]}
            />
            <TextInput
              value={revDate}
              onChangeText={setRevDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor="#94A3B8"
              style={[styles.input, { width: 112 }]}
            />
          </View>
          <Pressable
            onPress={() => void handleScheduleRevision()}
            style={styles.darkBtn}
          >
            <Text style={styles.btnText}>Schedule Revision</Text>
          </Pressable>
          {(snap?.revisionSchedule ?? []).slice(0, 8).map((r) => (
            <View key={r.id} style={styles.itemRow}>
              <View style={styles.flex}>
                <Text style={styles.itemTitle}>{r.topic}</Text>
                <Text style={styles.body}>
                  {r.subject} • Due {r.dueDate}
                </Text>
              </View>
              <Pressable
                onPress={() =>
                  void mobileStudyTrackerApi
                    .toggleRevisionItem(r.id)
                    .then(setSnap)
                    .catch((err) =>
                      setErrorMsg(err instanceof Error ? err.message : 'Update failed'),
                    )
                }
                style={[styles.chipBtn, r.completed && styles.chipDone]}
              >
                <Text style={styles.chipText}>
                  {r.completed ? 'Done' : 'Pending'}
                </Text>
              </Pressable>
            </View>
          ))}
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
  statsRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  statCard: {
    flex: 1,
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1E3A8A',
  },
  statValue: { color: '#FFF', fontSize: 18, fontWeight: '800' },
  statLabel: { color: BRAND_COLORS.lightBlue, fontSize: 10, marginTop: 2 },
  weeklyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#1D4ED8',
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  weeklyTitle: { color: '#FFF', fontSize: 14, fontWeight: '800' },
  weeklySub: { color: '#DBEAFE', fontSize: 11, marginTop: 2 },
  card: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1E3A8A',
    marginBottom: 14,
  },
  sectionTitle: { color: '#FFF', fontSize: 15, fontWeight: '700', marginBottom: 10 },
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
  rowGap: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  primaryBtn: {
    backgroundColor: BRAND_COLORS.electricBlue,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    alignItems: 'center',
  },
  darkBtn: {
    backgroundColor: '#1E3A8A',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    alignItems: 'center',
  },
  btnText: { color: '#FFF', fontWeight: '700', fontSize: 13 },
  body: { color: BRAND_COLORS.lightBlue, fontSize: 12, lineHeight: 17 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: '#1E3A8A',
    paddingTop: 10,
    marginTop: 10,
  },
  itemTitle: { color: '#FFF', fontSize: 13, fontWeight: '700' },
  chipBtn: {
    backgroundColor: '#1E3A8A',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipDone: { backgroundColor: '#15803D' },
  chipText: { color: '#FFF', fontSize: 11, fontWeight: '700' },
  successBox: {
    backgroundColor: '#052E16',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  successText: { color: '#86EFAC', fontSize: 12, fontWeight: '600' },
  errorBox: {
    backgroundColor: '#450A0A',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  errorText: { color: '#FECACA', fontSize: 12 },
});
