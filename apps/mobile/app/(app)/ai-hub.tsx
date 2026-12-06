import { Ionicons } from '@expo/vector-icons';
import { BRAND_COLORS } from '@universal-ai-learning/shared';
import { Link, useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const MODULES = [
  {
    href: '/(app)/ai-tutor',
    title: 'AI Doubt Tutor',
    sub: 'Step-by-step explanations, math/code help & saved doubts',
    icon: 'sparkles-outline' as const,
  },
  {
    href: '/(app)/ai-notes',
    title: 'AI Notes Generator',
    sub: '10 structured formats + section regeneration + share',
    icon: 'document-text-outline' as const,
  },
  {
    href: '/(app)/ai-mindmaps',
    title: 'Interactive Mind Maps',
    sub: 'Expandable hierarchy nodes with branch regeneration',
    icon: 'git-network-outline' as const,
  },
  {
    href: '/(app)/ai-flashcards',
    title: 'AI Flashcards',
    sub: 'Flip cards + Known / Revision SM-2 spaced repetition',
    icon: 'albums-outline' as const,
  },
  {
    href: '/(app)/ai-quiz',
    title: 'AI Practice Quiz',
    sub: 'MCQ, Numerical, Short Answer, Coding & instant explanations',
    icon: 'checkbox-outline' as const,
  },
  {
    href: '/(app)/ai-doc-chat',
    title: 'Document Q&A (RAG)',
    sub: 'Ask questions across uploaded PDFs with page citations',
    icon: 'chatbubbles-outline' as const,
  },
  {
    href: '/(app)/ai-revision',
    title: 'Revision Assistant',
    sub: 'Weak topics, core formulas & priority review queue',
    icon: 'refresh-circle-outline' as const,
  },
  {
    href: '/(app)/ai-saved',
    title: 'Saved AI Learning',
    sub: 'Unified archive across chats, notes, maps, decks & quizzes',
    icon: 'bookmark-outline' as const,
  },
];

export default function MobileAiHubScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color="#FFF" />
          </Pressable>
          <View style={styles.flex}>
            <Text style={styles.title}>AI Learning Engine</Text>
            <Text style={styles.sub}>Your study tools for doubts, notes, mind maps &amp; quizzes</Text>
          </View>
        </View>

        <View style={styles.grid}>
          {MODULES.map((m) => (
            <Link key={m.href} href={m.href as never} asChild>
              <Pressable style={styles.card}>
                <View style={styles.iconWrap}>
                  <Ionicons name={m.icon} size={22} color={BRAND_COLORS.electricBlue} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.cardTitle}>{m.title}</Text>
                  <Text style={styles.cardSub}>{m.sub}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={BRAND_COLORS.lightBlue} />
              </Pressable>
            </Link>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BRAND_COLORS.navyPrimary },
  scroll: { padding: 18, paddingBottom: 32 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: BRAND_COLORS.navySecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: '#FFF', fontSize: 20, fontWeight: '800' },
  sub: { color: BRAND_COLORS.lightBlue, fontSize: 12, marginTop: 2 },
  grid: { gap: 10 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.18)',
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: BRAND_COLORS.navyPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  cardSub: { color: BRAND_COLORS.lightBlue, fontSize: 12, marginTop: 2 },
});
