import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type FlashcardDTO,
  type FlashcardDeckDTO,
  type FlashcardMasteryStatus,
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

export default function MobileAiFlashcardsScreen() {
  const router = useRouter();
  const [decks, setDecks] = useState<FlashcardDeckDTO[]>([]);
  const [cards, setCards] = useState<FlashcardDTO[]>([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [topicPrompt, setTopicPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    try {
      const list = await mobileAiApi.listFlashcardDecks();
      setDecks(list);
      if (list.length > 0 && cards.length === 0) {
        setCards(list[0].cards ?? []);
      }
    } catch {
      // ignore initial failure
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function handleGenerate() {
    if (!topicPrompt.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await mobileAiApi.generateFlashcards({
        topicPrompt: topicPrompt.trim(),
        cardCount: 6,
      });
      setCards(res.deck.cards ?? []);
      setIndex(0);
      setFlipped(false);
      setTopicPrompt('');
      await refresh();
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Failed to generate deck.');
    } finally {
      setLoading(false);
    }
  }

  async function markMastery(status: FlashcardMasteryStatus) {
    const active = cards[index];
    if (!active) return;
    try {
      const res = await mobileAiApi.updateFlashcardMastery(
        active.id,
        status,
        status === 'KNOWN' ? 5 : 2,
      );
      setCards((prev) => prev.map((c) => (c.id === res.card.id ? res.card : c)));
      setFlipped(false);
      if (index < cards.length - 1) setIndex((i) => i + 1);
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Mastery update failed.');
    }
  }

  const active = cards[index];

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color="#FFF" />
          </Pressable>
          <View style={styles.flex}>
            <Text style={styles.title}>AI Flashcards</Text>
            <Text style={styles.sub}>Tap to flip &amp; track SM-2 mastery</Text>
          </View>
        </View>

        <View style={styles.card}>
          <TextInput
            value={topicPrompt}
            onChangeText={setTopicPrompt}
            placeholder="Topic for new flashcard deck..."
            placeholderTextColor="#7A94C9"
            style={styles.input}
          />
          <Pressable
            onPress={() => void handleGenerate()}
            disabled={loading || !topicPrompt.trim()}
            style={styles.primaryBtn}
          >
            {loading ? (
              <ActivityIndicator color="#FFF" size="small" />
            ) : (
              <Text style={styles.primaryText}>Generate Flashcard Deck</Text>
            )}
          </Pressable>
        </View>

        {error && <Text style={styles.errorText}>{error}</Text>}

        {decks.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {decks.map((d) => (
              <Pressable
                key={d.id}
                onPress={() => {
                  setCards(d.cards ?? []);
                  setIndex(0);
                  setFlipped(false);
                }}
                style={styles.pill}
              >
                <Text style={styles.pillText}>{d.title}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

        {active && (
          <View style={styles.deckArea}>
            <Text style={styles.counter}>
              Card {index + 1} / {cards.length} • {active.masteryStatus}
            </Text>
            <Pressable onPress={() => setFlipped((f) => !f)} style={styles.flashcard}>
              <Text style={styles.faceLabel}>
                {flipped ? 'ANSWER (TAP TO FLIP)' : 'QUESTION (TAP TO FLIP)'}
              </Text>
              <StudentText
                text={flipped ? active.backAnswer : active.frontQuestion}
                style={styles.faceText}
                inline
              />
              {flipped && active.explanation ? (
                <StudentText text={active.explanation} style={styles.explainText} />
              ) : null}
            </Pressable>

            <View style={styles.actionRow}>
              <Pressable
                onPress={() => void markMastery('REVISION')}
                style={[styles.actionBtn, styles.revBtn]}
              >
                <Text style={styles.actionText}>Need Revision</Text>
              </Pressable>
              <Pressable
                onPress={() => void markMastery('KNOWN')}
                style={[styles.actionBtn, styles.knownBtn]}
              >
                <Text style={styles.actionText}>Mark Known</Text>
              </Pressable>
            </View>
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
  card: { backgroundColor: BRAND_COLORS.navySecondary, borderRadius: 16, padding: 14, gap: 10 },
  input: { backgroundColor: BRAND_COLORS.navyPrimary, color: '#FFF', borderRadius: 12, padding: 12 },
  primaryBtn: { backgroundColor: BRAND_COLORS.electricBlue, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  primaryText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
  errorText: { color: '#FCA5A5', fontSize: 12 },
  row: { gap: 8 },
  pill: { backgroundColor: BRAND_COLORS.navySecondary, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  pillText: { color: '#FFF', fontSize: 11, fontWeight: '600' },
  deckArea: { gap: 12 },
  counter: { color: BRAND_COLORS.lightBlue, fontSize: 12, fontWeight: '700' },
  flashcard: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 18,
    padding: 24,
    minHeight: 200,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: BRAND_COLORS.electricBlue,
    gap: 10,
  },
  faceLabel: { color: BRAND_COLORS.electricBlue, fontSize: 11, fontWeight: '800' },
  faceText: { color: '#FFF', fontSize: 17, fontWeight: '700', textAlign: 'center' },
  explainText: { color: BRAND_COLORS.lightBlue, fontSize: 12, textAlign: 'center' },
  actionRow: { flexDirection: 'row', gap: 10 },
  actionBtn: { flex: 1, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  revBtn: { backgroundColor: 'rgba(245,158,11,0.28)', borderWidth: 1, borderColor: '#F59E0B' },
  knownBtn: { backgroundColor: '#059669' },
  actionText: { color: '#FFF', fontWeight: '700', fontSize: 13 },
});
