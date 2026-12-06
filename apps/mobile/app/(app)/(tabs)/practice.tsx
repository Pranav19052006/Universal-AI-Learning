import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type PublicExamCatalogItem,
} from '@universal-ai-learning/shared';
import { Link } from 'expo-router';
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
import { MobileApiError, mobileApiRequest } from '../../../src/lib/apiClient';

const PRACTICE_MODES = [
  { key: 'DPP', title: 'Daily Practice Problems (DPP)', desc: 'Daily mixed topic drills & streak builder' },
  { key: 'CHAPTER', title: 'Chapter-Wise Practice', desc: 'Targeted conceptual & numerical sets' },
  { key: 'PYQ', title: 'Previous Year Questions (PYQ)', desc: 'Year & shift-tagged authentic questions' },
  { key: 'MOCK', title: 'Timed Tests & Mock Exams', desc: 'Configurable marking & countdown runner' },
];

export default function MobilePracticeScreen() {
  const [search, setSearch] = useState('');
  const [exams, setExams] = useState<PublicExamCatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setError(null);
      const query = search.trim()
        ? `?search=${encodeURIComponent(search.trim())}`
        : '';
      mobileApiRequest<PublicExamCatalogItem[]>(`/catalog/exams${query}`, {
        method: 'GET',
      })
        .then((data) => {
          if (active) setExams(data);
        })
        .catch((err) => {
          if (active) {
            setExams([]);
            setError(
              err instanceof MobileApiError
                ? err.message
                : 'Catalogue database unavailable.',
            );
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Practice &amp; Examinations</Text>
        <Text style={styles.subtitle}>
          DPPs, Chapter Drills, PYQs &amp; Server-Timed Mock Exams
        </Text>

        <View style={styles.modesGrid}>
          <Link href="/(app)/exam-bank" asChild>
            <Pressable style={styles.modeCard}>
              <Text style={styles.modeTitle}>Universal Question Bank</Text>
              <Text style={styles.modeDesc}>Browse verified PYQs, imported &amp; practice items</Text>
              <View style={styles.modeFooter}>
                <Text style={styles.modeAction}>Browse Bank</Text>
                <Ionicons name="arrow-forward" size={14} color={BRAND_COLORS.electricBlue} />
              </View>
            </Pressable>
          </Link>
          <Link href="/(app)/exam-dpp" asChild>
            <Pressable style={styles.modeCard}>
              <Text style={styles.modeTitle}>Daily Practice Papers (DPP)</Text>
              <Text style={styles.modeDesc}>Daily mixed, chapter &amp; weak-topic drills</Text>
              <View style={styles.modeFooter}>
                <Text style={styles.modeAction}>Open DPPs</Text>
                <Ionicons name="arrow-forward" size={14} color={BRAND_COLORS.electricBlue} />
              </View>
            </Pressable>
          </Link>
          <Link href={{ pathname: '/(app)/exam-bank', params: { mode: 'PYQ' } }} asChild>
            <Pressable style={styles.modeCard}>
              <Text style={styles.modeTitle}>Previous Year Questions (PYQ)</Text>
              <Text style={styles.modeDesc}>Year &amp; shift-tagged verified questions</Text>
              <View style={styles.modeFooter}>
                <Text style={styles.modeAction}>Explore PYQs</Text>
                <Ionicons name="arrow-forward" size={14} color={BRAND_COLORS.electricBlue} />
              </View>
            </Pressable>
          </Link>
          <Link href={{ pathname: '/(app)/exam-runner', params: { mode: 'MOCK' } }} asChild>
            <Pressable style={styles.modeCard}>
              <Text style={styles.modeTitle}>Timed CBT Mock Exams</Text>
              <Text style={styles.modeDesc}>Configurable marking &amp; countdown runner</Text>
              <View style={styles.modeFooter}>
                <Text style={styles.modeAction}>Open Runner</Text>
                <Ionicons name="arrow-forward" size={14} color={BRAND_COLORS.electricBlue} />
              </View>
            </Pressable>
          </Link>
          <Link href="/(app)/exam-bookmarks" asChild>
            <Pressable style={styles.modeCard}>
              <Text style={styles.modeTitle}>Bookmarked Questions</Text>
              <Text style={styles.modeDesc}>Saved questions &amp; personal notes</Text>
              <View style={styles.modeFooter}>
                <Text style={styles.modeAction}>View Saved</Text>
                <Ionicons name="arrow-forward" size={14} color={BRAND_COLORS.electricBlue} />
              </View>
            </Pressable>
          </Link>
          <Link href="/(app)/exam-incorrect" asChild>
            <Pressable style={styles.modeCard}>
              <Text style={styles.modeTitle}>Mistake Bank &amp; Revision</Text>
              <Text style={styles.modeDesc}>Track wrong answers &amp; mark mastered</Text>
              <View style={styles.modeFooter}>
                <Text style={styles.modeAction}>Review Mistakes</Text>
                <Ionicons name="arrow-forward" size={14} color={BRAND_COLORS.electricBlue} />
              </View>
            </Pressable>
          </Link>
          <Link href="/(app)/exam-analytics" asChild>
            <Pressable style={styles.modeCard}>
              <Text style={styles.modeTitle}>Performance Analytics</Text>
              <Text style={styles.modeDesc}>Accuracy, subject breakdown &amp; weak topics</Text>
              <View style={styles.modeFooter}>
                <Text style={styles.modeAction}>View Reports</Text>
                <Ionicons name="arrow-forward" size={14} color={BRAND_COLORS.electricBlue} />
              </View>
            </Pressable>
          </Link>
        </View>

        <Text style={styles.sectionHeading}>Configurable Examination Catalogue</Text>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search exam name or code..."
          placeholderTextColor="#94A3B8"
          style={styles.searchInput}
        />

        {loading ? (
          <ActivityIndicator color={BRAND_COLORS.electricBlue} style={styles.loader} />
        ) : error ? (
          <View style={styles.infoBox}>
            <Text style={styles.infoText}>{error}</Text>
          </View>
        ) : exams.length === 0 ? (
          <View style={styles.infoBox}>
            <Text style={styles.infoText}>
              No active examinations matched your search.
            </Text>
          </View>
        ) : (
          exams.map((exam) => (
            <Link
              key={exam.id}
              href={{
                pathname: '/(app)/exam-runner',
                params: { mode: 'MOCK', examId: exam.id, examName: exam.name },
              }}
              asChild
            >
              <Pressable style={styles.examRow}>
                <View style={styles.examRowTop}>
                  <Text style={styles.examBadge}>{exam.domainGroup}</Text>
                  <Text style={styles.examCode}>{exam.code}</Text>
                </View>
                <Text style={styles.examName}>{exam.name}</Text>
                <Text style={styles.examMeta}>
                  {exam.durationMinutes} mins • {exam.totalMarks} marks • +
                  {exam.positiveMarks}/-{exam.negativeMarks}
                </Text>
              </Pressable>
            </Link>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BRAND_COLORS.navyPrimary },
  scroll: { padding: 18, paddingBottom: 32 },
  title: { color: '#FFF', fontSize: 22, fontWeight: '800' },
  subtitle: { color: BRAND_COLORS.lightBlue, fontSize: 13, marginTop: 4, marginBottom: 16 },
  modesGrid: { gap: 10, marginBottom: 20 },
  modeCard: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.2)',
  },
  modeTitle: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  modeDesc: { color: BRAND_COLORS.lightBlue, fontSize: 12, marginTop: 4 },
  modeFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  modeAction: { color: BRAND_COLORS.electricBlue, fontSize: 12, fontWeight: '700' },
  sectionHeading: { color: '#FFF', fontSize: 16, fontWeight: '700', marginBottom: 10 },
  searchInput: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.25)',
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 46,
    color: '#FFF',
    marginBottom: 12,
  },
  loader: { marginVertical: 20 },
  infoBox: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.2)',
  },
  infoText: { color: BRAND_COLORS.lightBlue, fontSize: 13 },
  examRow: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.2)',
    marginBottom: 10,
  },
  examRowTop: { flexDirection: 'row', justifyContent: 'space-between' },
  examBadge: { color: BRAND_COLORS.electricBlue, fontSize: 11, fontWeight: '700' },
  examCode: { color: BRAND_COLORS.lightBlue, fontSize: 11 },
  examName: { color: '#FFF', fontSize: 15, fontWeight: '700', marginTop: 4 },
  examMeta: { color: BRAND_COLORS.lightBlue, fontSize: 12, marginTop: 4 },
});
