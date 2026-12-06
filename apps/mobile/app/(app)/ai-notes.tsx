import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type GeneratedNoteDTO,
  type NoteOutputFormat,
} from '@universal-ai-learning/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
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
import { StudentText } from '../../src/components/StudentText';
import { mobileAiApi } from '../../src/lib/aiApi';
import { MobileApiError } from '../../src/lib/apiClient';
import { mobileStudyTrackerApi } from '../../src/lib/studyTrackerApi';

const FORMATS: NoteOutputFormat[] = [
  'DETAILED',
  'VERY_SHORT',
  'FORMULA_SHEET',
  'LAST_MINUTE_REVISION',
  'CHAPTER_WISE',
  'KEY_CONCEPTS',
];

export default function MobileAiNotesScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ resourceId?: string; format?: string }>();
  const [notes, setNotes] = useState<GeneratedNoteDTO[]>([]);
  const [selected, setSelected] = useState<GeneratedNoteDTO | null>(null);
  const [topicPrompt, setTopicPrompt] = useState('');
  const [noteFormat, setNoteFormat] = useState<NoteOutputFormat>(
    () => (params.format as NoteOutputFormat) || 'DETAILED',
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    try {
      const list = await mobileAiApi.listNotes();
      setNotes(list);
      if (list.length > 0 && !selected) setSelected(list[0]);
    } catch {
      // ignore initial load errors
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
      const res = await mobileAiApi.generateNote({
        resourceId: params.resourceId || null,
        topicPrompt: topicPrompt.trim(),
        noteFormat,
      });
      setSelected(res.note);
      await mobileStudyTrackerApi
        .recordActivity({ minutes: 10, topic: res.note.title })
        .catch(() => {});
      setTopicPrompt('');
      await refresh();
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Failed to generate notes.');
    } finally {
      setLoading(false);
    }
  }

  async function handleShare() {
    if (!selected) return;
    await Share.share({
      title: selected.title,
      message: selected.contentMarkdown,
    });
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color="#FFF" />
          </Pressable>
          <View style={styles.flex}>
            <Text style={styles.title}>AI Notes Generator</Text>
            <Text style={styles.sub}>Generate, refine &amp; share study notes</Text>
          </View>
          {selected && (
            <Pressable onPress={() => void handleShare()} style={styles.backBtn}>
              <Ionicons name="share-outline" size={20} color="#FFF" />
            </Pressable>
          )}
        </View>

        <View style={styles.card}>
          <TextInput
            value={topicPrompt}
            onChangeText={setTopicPrompt}
            placeholder="Topic or chapter title..."
            placeholderTextColor="#7A94C9"
            style={styles.input}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {FORMATS.map((fmt) => (
              <Pressable
                key={fmt}
                onPress={() => setNoteFormat(fmt)}
                style={[styles.pill, noteFormat === fmt && styles.pillActive]}
              >
                <Text style={styles.pillText}>{fmt.replace(/_/g, ' ')}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <Pressable
            onPress={() => void handleGenerate()}
            disabled={loading || !topicPrompt.trim()}
            style={styles.primaryBtn}
          >
            {loading ? (
              <ActivityIndicator color="#FFF" size="small" />
            ) : (
              <Text style={styles.primaryText}>Generate Notes</Text>
            )}
          </Pressable>
        </View>

        {error && <Text style={styles.errorText}>{error}</Text>}

        {notes.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {notes.map((n) => (
              <Pressable
                key={n.id}
                onPress={() => setSelected(n)}
                style={[styles.pill, selected?.id === n.id && styles.pillActive]}
              >
                <Text style={styles.pillText}>{n.title}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

        {selected && (
          <View style={styles.card}>
            <Text style={styles.noteTitle}>{selected.title}</Text>
            <Text style={styles.noteMeta}>{selected.noteFormat.replace(/_/g, ' ')}</Text>
            {selected.sections.map((sec) => (
              <View key={sec.id} style={styles.secBox}>
                <StudentText text={sec.heading} style={styles.secHead} inline />
                <StudentText text={sec.body} style={styles.secBody} />
              </View>
            ))}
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
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: BRAND_COLORS.navySecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: '#FFF', fontSize: 19, fontWeight: '800' },
  sub: { color: BRAND_COLORS.lightBlue, fontSize: 12 },
  card: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  input: {
    backgroundColor: BRAND_COLORS.navyPrimary,
    color: '#FFF',
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
  },
  row: { gap: 8 },
  pill: {
    backgroundColor: BRAND_COLORS.navyPrimary,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  pillActive: { backgroundColor: BRAND_COLORS.electricBlue },
  pillText: { color: '#FFF', fontSize: 11, fontWeight: '600' },
  primaryBtn: {
    backgroundColor: BRAND_COLORS.electricBlue,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
  errorText: { color: '#FCA5A5', fontSize: 12 },
  noteTitle: { color: '#FFF', fontSize: 17, fontWeight: '800' },
  noteMeta: { color: BRAND_COLORS.electricBlue, fontSize: 11, fontWeight: '700' },
  secBox: {
    backgroundColor: BRAND_COLORS.navyPrimary,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  secHead: { color: '#FFF', fontSize: 14, fontWeight: '700' },
  secBody: { color: BRAND_COLORS.lightBlue, fontSize: 13, lineHeight: 19 },
});
