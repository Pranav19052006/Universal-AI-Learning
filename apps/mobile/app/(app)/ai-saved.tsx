import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type AIConversationDTO,
  type FlashcardDeckDTO,
  type GeneratedNoteDTO,
  type GeneratedQuizDTO,
  type MindMapDTO,
} from '@universal-ai-learning/shared';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { mobileAiApi } from '../../src/lib/aiApi';

export default function MobileAiSavedScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [convs, setConvs] = useState<AIConversationDTO[]>([]);
  const [notes, setNotes] = useState<GeneratedNoteDTO[]>([]);
  const [maps, setMaps] = useState<MindMapDTO[]>([]);
  const [decks, setDecks] = useState<FlashcardDeckDTO[]>([]);
  const [quizzes, setQuizzes] = useState<GeneratedQuizDTO[]>([]);

  useEffect(() => {
    Promise.all([
      mobileAiApi.listConversations({ savedOnly: true }).catch(() => []),
      mobileAiApi.listNotes().catch(() => []),
      mobileAiApi.listMindMaps().catch(() => []),
      mobileAiApi.listFlashcardDecks().catch(() => []),
      mobileAiApi.listQuizzes().catch(() => []),
    ]).then(([c, n, m, d, q]) => {
      setConvs(c);
      setNotes(n);
      setMaps(m);
      setDecks(d);
      setQuizzes(q);
    });
  }, []);

  const norm = query.trim().toLowerCase();
  const matches = (t: string) => !norm || t.toLowerCase().includes(norm);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color="#FFF" />
          </Pressable>
          <View style={styles.flex}>
            <Text style={styles.title}>Saved AI Learning</Text>
            <Text style={styles.sub}>Doubts, Notes, Mind Maps, Decks &amp; Quizzes</Text>
          </View>
        </View>

        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search saved AI content..."
          placeholderTextColor="#7A94C9"
          style={styles.input}
        />

        <View style={styles.card}>
          <Text style={styles.secTitle}>Saved Tutor &amp; Doc Chats ({convs.filter((x) => matches(x.title)).length})</Text>
          {convs.filter((x) => matches(x.title)).map((c) => (
            <Text key={c.id} style={styles.item}>• {c.title}</Text>
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.secTitle}>AI Study Notes ({notes.filter((x) => matches(x.title)).length})</Text>
          {notes.filter((x) => matches(x.title)).map((n) => (
            <Text key={n.id} style={styles.item}>• {n.title}</Text>
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.secTitle}>Mind Maps, Decks &amp; Quizzes</Text>
          {maps.filter((x) => matches(x.title)).map((m) => (
            <Text key={m.id} style={styles.item}>• Mind Map: {m.title}</Text>
          ))}
          {decks.filter((x) => matches(x.title)).map((d) => (
            <Text key={d.id} style={styles.item}>• Deck: {d.title} ({d.cardCount})</Text>
          ))}
          {quizzes.filter((x) => matches(x.title)).map((q) => (
            <Text key={q.id} style={styles.item}>• Quiz: {q.title}</Text>
          ))}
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
  input: { backgroundColor: BRAND_COLORS.navySecondary, color: '#FFF', borderRadius: 12, padding: 12 },
  card: { backgroundColor: BRAND_COLORS.navySecondary, borderRadius: 16, padding: 14, gap: 6 },
  secTitle: { color: '#FFF', fontSize: 14, fontWeight: '700' },
  item: { color: BRAND_COLORS.lightBlue, fontSize: 12 },
});
