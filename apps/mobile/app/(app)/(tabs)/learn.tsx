import { Ionicons } from '@expo/vector-icons';
import { BRAND_COLORS } from '@universal-ai-learning/shared';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMobileAuth } from '../../../src/context/AuthContext';

type WorkspaceSection =
  | 'SUBJECTS'
  | 'CHAPTERS_TOPICS'
  | 'RESOURCES_PDF'
  | 'NOTES'
  | 'FLASHCARDS'
  | 'MIND_MAPS'
  | 'SAVED_DOUBTS';

const SECTIONS: Array<{ key: WorkspaceSection; label: string }> = [
  { key: 'SUBJECTS', label: 'Subjects' },
  { key: 'CHAPTERS_TOPICS', label: 'Chapters & Topics' },
  { key: 'RESOURCES_PDF', label: 'Resources & PDFs' },
  { key: 'NOTES', label: 'Notes' },
  { key: 'FLASHCARDS', label: 'Flashcards' },
  { key: 'MIND_MAPS', label: 'Mind Maps' },
  { key: 'SAVED_DOUBTS', label: 'Saved Doubts' },
];

export default function MobileLearnWorkspaceScreen() {
  const { profile } = useMobileAuth();
  const [selected, setSelected] = useState<WorkspaceSection>('SUBJECTS');

  const sectionDetails: Record<
    WorkspaceSection,
    { title: string; status: string; emptyHint: string }
  > = {
    SUBJECTS: {
      title: 'Subjects & Syllabus Tracks',
      status: 'Configurable Schema Ready (Phase 4 Catalog Sync)',
      emptyHint: `Your active category is ${profile?.learnerCategory ?? 'not selected yet'}. Once syllabus APIs launch in Part 6, subjects for your track will appear here automatically.`,
    },
    CHAPTERS_TOPICS: {
      title: 'Chapters & Hierarchical Topics',
      status: 'Database Schema Implemented',
      emptyHint:
        'Chapters and weightage-tagged topics will populate from your selected exam syllabus.',
    },
    RESOURCES_PDF: {
      title: 'Learning & PDF Resources',
      status: 'Upcoming • Secure Upload & RAG Indexing',
      emptyHint:
        'No uploaded PDFs yet. Authorised PDF uploads and chunked RAG indexing connect here in the Resources phase.',
    },
    NOTES: {
      title: 'Study Notes',
      status: 'Upcoming • AI & Manual Markdown Notes',
      emptyHint:
        'No saved notes yet. AI-synthesized and personal Markdown notes will sync across Web and Android.',
    },
    FLASHCARDS: {
      title: 'Spaced-Repetition Flashcards',
      status: 'Upcoming • SM-2 Review Engine',
      emptyHint:
        'No flashcard decks created yet. Swipeable active-recall review cards will appear here.',
    },
    MIND_MAPS: {
      title: 'Visual Mind Maps',
      status: 'Upcoming • Concept Graph Viewer',
      emptyHint:
        'No mind maps saved yet. Interactive topic hierarchy maps will render here once generated.',
    },
    SAVED_DOUBTS: {
      title: 'Saved AI Tutor Doubts',
      status: 'AI Chat Interface Ready',
      emptyHint:
        'No saved doubts yet. Open AI Tutor below to ask questions and bookmark explanations.',
    },
  };

  const activeDetail = sectionDetails[selected];

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Text style={styles.title}>Learning Workspace</Text>
          <Text style={styles.subtitle}>
            Structured syllabuses, notes, flashcards, mind maps &amp; AI tutor
          </Text>
        </View>

        <Link href="/(app)/integrations" asChild>
          <Pressable style={[styles.tutorBanner, { backgroundColor: BRAND_COLORS.orangeAccent }]}>
            <Ionicons name="layers" size={20} color="#FFF" />
            <View style={styles.flex}>
              <Text style={styles.tutorTitle}>My Connected Batches (Physics Wallah)</Text>
              <Text style={styles.tutorSub}>
                Organise PW batches, DPPs &amp; import authorised PDFs into Gemini AI
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#FFF" />
          </Pressable>
        </Link>

        <Link href="/(app)/import-material" asChild>
          <Pressable style={styles.tutorBanner}>
            <Ionicons name="logo-youtube" size={20} color="#FFF" />
            <View style={styles.flex}>
              <Text style={styles.tutorTitle}>Import Learning Material</Text>
              <Text style={styles.tutorSub}>
                Import YouTube videos, Shorts, playlists &amp; coaching batch lectures
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={BRAND_COLORS.lightBlue} />
          </Pressable>
        </Link>

        <Link href="/(app)/resources" asChild>
          <Pressable style={[styles.tutorBanner, { backgroundColor: BRAND_COLORS.navySecondary }]}>
            <Ionicons name="folder-open-outline" size={20} color="#FFF" />
            <View style={styles.flex}>
              <Text style={styles.tutorTitle}>My Learning Library</Text>
              <Text style={styles.tutorSub}>
                PDFs, DOCX, PPTX, TXT, OCR images, YouTube &amp; batch lectures
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={BRAND_COLORS.lightBlue} />
          </Pressable>
        </Link>

        <Link href="/(app)/ai-hub" asChild>
          <Pressable style={[styles.tutorBanner, { backgroundColor: BRAND_COLORS.navySecondary }]}>
            <Ionicons name="sparkles" size={20} color="#FFF" />
            <View style={styles.flex}>
              <Text style={styles.tutorTitle}>Open AI Learning Engine</Text>
              <Text style={styles.tutorSub}>
                AI Tutor, Notes, Mind Maps, Flashcards, Quizzes &amp; Document Q&amp;A
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={BRAND_COLORS.lightBlue} />
          </Pressable>
        </Link>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsRow}
        >
          {SECTIONS.map((item) => {
            const active = selected === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => setSelected(item.key)}
                style={[styles.tabPill, active && styles.tabPillActive]}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.card}>
          <Text style={styles.badge}>{activeDetail.status}</Text>
          <Text style={styles.cardTitle}>{activeDetail.title}</Text>
          <Text style={styles.cardBody}>{activeDetail.emptyHint}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BRAND_COLORS.navyPrimary },
  flex: { flex: 1 },
  scroll: { padding: 18, paddingBottom: 32 },
  header: { marginBottom: 16 },
  title: { color: '#FFF', fontSize: 22, fontWeight: '800' },
  subtitle: { color: BRAND_COLORS.lightBlue, fontSize: 13, marginTop: 4 },
  tutorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: BRAND_COLORS.electricBlue,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  tutorTitle: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  tutorSub: { color: '#E0ECFF', fontSize: 12, marginTop: 2 },
  tabsRow: { gap: 8, paddingBottom: 14 },
  tabPill: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.2)',
  },
  tabPillActive: {
    backgroundColor: BRAND_COLORS.white,
    borderColor: BRAND_COLORS.white,
  },
  tabText: { color: BRAND_COLORS.lightBlue, fontSize: 12, fontWeight: '600' },
  tabTextActive: { color: BRAND_COLORS.navyPrimary, fontWeight: '700' },
  card: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.2)',
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: BRAND_COLORS.navyPrimary,
    color: BRAND_COLORS.electricBlue,
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 10,
  },
  cardTitle: { color: '#FFF', fontSize: 18, fontWeight: '700' },
  cardBody: {
    color: BRAND_COLORS.lightBlue,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 8,
  },
});
