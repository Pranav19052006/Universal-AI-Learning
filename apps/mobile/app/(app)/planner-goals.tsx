import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type ExamCategory,
  type PreferredStudySlot,
} from '@universal-ai-learning/shared';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { mobilePlannerApi } from '../../src/lib/plannerApi';

export default function MobilePlannerGoalsScreen() {
  const router = useRouter();
  const [goalCategory] = useState<ExamCategory>('COMPETITIVE');
  const [educationLevel, setEducationLevel] = useState('Class 12');
  const [courseOrDegree, setCourseOrDegree] = useState('JEE Main');
  const [targetTitle, setTargetTitle] = useState('');
  const [examDate, setExamDate] = useState('');
  const [subjectsText, setSubjectsText] = useState('Physics, Chemistry, Mathematics');
  const [pendingChaptersText, setPendingChaptersText] = useState('');
  const [dailyHours, setDailyHours] = useState('2.5');
  const [preferredSlot, setPreferredSlot] = useState<PreferredStudySlot>('EVENING');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([mobilePlannerApi.listGoals(), mobilePlannerApi.getAvailability()])
      .then(([gRes, aRes]) => {
        const g = gRes.goals[0];
        if (g) {
          setEducationLevel(g.educationLevel);
          setCourseOrDegree(g.courseOrDegree);
          setTargetTitle(g.targetTitle);
          setExamDate(g.examDate ?? '');
          setSubjectsText(g.subjects.join(', '));
          setPendingChaptersText(g.pendingChapters.join(', '));
        }
        if (aRes.availability) {
          setDailyHours(String(aRes.availability.dailyStudyHours));
          setPreferredSlot(aRes.availability.preferredSlot);
        }
      })
      .catch(() => undefined);
  }, []);

  async function saveAll() {
    setError(null);
    setNotice(null);
    try {
      await mobilePlannerApi.saveGoal({
        goalCategory,
        educationLevel,
        courseOrDegree,
        targetTitle: targetTitle.trim() || `${courseOrDegree} Goal`,
        examDate: examDate.trim() || null,
        subjects: subjectsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        pendingChapters: pendingChaptersText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      await mobilePlannerApi.saveAvailability({
        dailyStudyHours: Number(dailyHours) || 2,
        preferredSlot,
        weeklyHolidays: ['SUNDAY'],
      });
      setNotice('Goal and daily study hours saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save goal.');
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
            <Text style={styles.title}>Study Goal &amp; Hours</Text>
            <Text style={styles.sub}>Exam target, chapters &amp; daily availability</Text>
          </View>
        </View>

        {notice && <Text style={styles.notice}>{notice}</Text>}
        {error && <Text style={styles.error}>{error}</Text>}

        <View style={styles.card}>
          <Text style={styles.label}>Goal Title</Text>
          <TextInput
            value={targetTitle}
            onChangeText={setTargetTitle}
            placeholder="e.g. JEE Main 2027 Prep"
            placeholderTextColor="#7A94C9"
            style={styles.input}
          />
          <Text style={styles.label}>Education Level &amp; Course</Text>
          <TextInput
            value={educationLevel}
            onChangeText={setEducationLevel}
            style={styles.input}
          />
          <TextInput
            value={courseOrDegree}
            onChangeText={setCourseOrDegree}
            style={styles.input}
          />
          <Text style={styles.label}>Exam Date (YYYY-MM-DD)</Text>
          <TextInput
            value={examDate}
            onChangeText={setExamDate}
            placeholder="2027-01-20"
            placeholderTextColor="#7A94C9"
            style={styles.input}
          />
          <Text style={styles.label}>Subjects &amp; Pending Chapters (CSV)</Text>
          <TextInput value={subjectsText} onChangeText={setSubjectsText} style={styles.input} />
          <TextInput
            value={pendingChaptersText}
            onChangeText={setPendingChaptersText}
            placeholder="Pending chapters..."
            placeholderTextColor="#7A94C9"
            style={styles.input}
          />
          <Text style={styles.label}>Daily Study Hours</Text>
          <TextInput
            value={dailyHours}
            onChangeText={setDailyHours}
            keyboardType="decimal-pad"
            style={styles.input}
          />
          <Pressable onPress={() => void saveAll()} style={styles.priBtn}>
            <Text style={styles.btnText}>Save Goal &amp; Availability</Text>
          </Pressable>
        </View>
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
  notice: { color: '#6EE7B7', fontSize: 12, fontWeight: '600' },
  error: { color: '#FCA5A5', fontSize: 12 },
  card: { backgroundColor: BRAND_COLORS.navySecondary, borderRadius: 16, padding: 14, gap: 10 },
  label: { color: BRAND_COLORS.lightBlue, fontSize: 12, fontWeight: '600' },
  input: { backgroundColor: BRAND_COLORS.navyPrimary, color: '#FFF', borderRadius: 12, padding: 12 },
  priBtn: { backgroundColor: BRAND_COLORS.electricBlue, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  btnText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
});
