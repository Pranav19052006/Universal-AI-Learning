import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type AIConversationDTO,
  type ExplanationLevel,
  type ExplanationStyle,
  type TutorFollowUpAction,
} from '@universal-ai-learning/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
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

const LEVELS: ExplanationLevel[] = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXAM_FOCUSED'];
const FOLLOW_UPS: Array<{ action: TutorFollowUpAction; label: string }> = [
  { action: 'SIMPLER', label: 'Simpler' },
  { action: 'EXAMPLE', label: 'Example' },
  { action: 'ANALOGY', label: 'Analogy' },
  { action: 'MATH_STEPS', label: 'Math Steps' },
  { action: 'CODE_EXPLAIN', label: 'Explain Code' },
];

export default function MobileAiTutorScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ resourceId?: string }>();
  const [conversation, setConversation] = useState<AIConversationDTO | null>(null);
  const [level, setLevel] = useState<ExplanationLevel>('INTERMEDIATE');
  const [style] = useState<ExplanationStyle>('STEP_BY_STEP');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function ask(questionText: string, followUpAction: TutorFollowUpAction = 'STANDARD') {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;
    setError(null);
    setLoading(true);
    try {
      const res = await mobileAiApi.askTutor({
        conversationId: conversation?.id ?? null,
        question: trimmed,
        resourceId: params.resourceId || null,
        explanationLevel: level,
        explanationStyle: style,
        followUpAction,
      });
      setConversation(res.conversation);
      if (followUpAction === 'STANDARD') setInput('');
    } catch (err) {
      setError(
        err instanceof MobileApiError ? err.message : 'Unable to reach AI Tutor backend.',
      );
    } finally {
      setLoading(false);
    }
  }

  async function toggleSave() {
    if (!conversation) return;
    try {
      const res = await mobileAiApi.toggleSaveConversation(
        conversation.id,
        !conversation.isSaved,
      );
      setConversation(res.conversation);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save conversation.');
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color="#FFF" />
          </Pressable>
          <View style={styles.flex}>
            <Text style={styles.headerTitle}>AI Doubt Tutor</Text>
            <Text style={styles.headerSub}>Step-by-step adaptive explanations</Text>
          </View>
          {conversation && (
            <Pressable onPress={() => void toggleSave()} style={styles.saveBtn}>
              <Ionicons
                name={conversation.isSaved ? 'bookmark' : 'bookmark-outline'}
                size={18}
                color="#FFF"
              />
            </Pressable>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.pillsRow}
          style={styles.pillsWrap}
        >
          {LEVELS.map((lvl) => (
            <Pressable
              key={lvl}
              onPress={() => setLevel(lvl)}
              style={[styles.pill, level === lvl && styles.pillActive]}
            >
              <Text style={[styles.pillText, level === lvl && styles.pillTextActive]}>
                {lvl.replace('_', ' ')}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <ScrollView contentContainerStyle={styles.chatScroll}>
          {!conversation || (conversation.messages ?? []).length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="sparkles" size={26} color={BRAND_COLORS.electricBlue} />
              <Text style={styles.emptyTitle}>Ask Any Doubt</Text>
              <Text style={styles.emptySub}>
                Ask conceptual questions, derivations, scientific mechanisms, or code doubts.
              </Text>
            </View>
          ) : (
            (conversation.messages ?? []).map((msg) => (
              <View
                key={msg.id}
                style={[
                  styles.bubble,
                  msg.role === 'USER' ? styles.userBubble : styles.aiBubble,
                ]}
              >
                <Text style={styles.roleLabel}>
                  {msg.role === 'USER' ? 'YOU' : 'VIDYA × VIGYAN AI Tutor'}
                </Text>
                <StudentText text={msg.content} style={styles.msgText} />
              </View>
            ))
          )}
        </ScrollView>

        {conversation && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillsRow}
            style={styles.followUpWrap}
          >
            {FOLLOW_UPS.map((f) => (
              <Pressable
                key={f.action}
                onPress={() =>
                  void ask(`Follow-up (${f.label}): clarify previous answer.`, f.action)
                }
                style={styles.followUpPill}
              >
                <Text style={styles.followUpText}>{f.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

        {error && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <View style={styles.composer}>
          <TextInput
            style={styles.input}
            value={input}
            onChangeText={setInput}
            placeholder="Type your question..."
            placeholderTextColor="#7A94C9"
            multiline
          />
          <Pressable
            onPress={() => void ask(input, 'STANDARD')}
            disabled={loading || !input.trim()}
            style={styles.sendBtn}
          >
            {loading ? (
              <ActivityIndicator color="#FFF" size="small" />
            ) : (
              <Ionicons name="send" size={18} color="#FFF" />
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BRAND_COLORS.navyPrimary },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: BRAND_COLORS.navySecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: BRAND_COLORS.navySecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { color: '#FFF', fontSize: 18, fontWeight: '800' },
  headerSub: { color: BRAND_COLORS.lightBlue, fontSize: 11 },
  pillsWrap: { maxHeight: 42 },
  followUpWrap: { maxHeight: 40 },
  pillsRow: { paddingHorizontal: 14, gap: 8, alignItems: 'center' },
  pill: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  pillActive: { backgroundColor: BRAND_COLORS.electricBlue },
  pillText: { color: BRAND_COLORS.lightBlue, fontSize: 11, fontWeight: '600' },
  pillTextActive: { color: '#FFF' },
  chatScroll: { padding: 14, gap: 10 },
  emptyCard: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
  },
  emptyTitle: { color: '#FFF', fontSize: 16, fontWeight: '700', marginTop: 8 },
  emptySub: {
    color: BRAND_COLORS.lightBlue,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
  },
  bubble: { borderRadius: 14, padding: 12 },
  userBubble: {
    backgroundColor: BRAND_COLORS.electricBlue,
    alignSelf: 'flex-end',
    maxWidth: '86%',
  },
  aiBubble: {
    backgroundColor: BRAND_COLORS.navySecondary,
    alignSelf: 'flex-start',
    maxWidth: '94%',
  },
  roleLabel: {
    color: '#D8E6FF',
    fontSize: 10,
    fontWeight: '700',
    marginBottom: 4,
  },
  msgText: { color: '#FFF', fontSize: 13, lineHeight: 19 },
  followUpPill: {
    borderWidth: 1,
    borderColor: BRAND_COLORS.electricBlue,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: BRAND_COLORS.navySecondary,
  },
  followUpText: { color: BRAND_COLORS.lightBlue, fontSize: 11, fontWeight: '600' },
  errorBanner: {
    marginHorizontal: 14,
    marginBottom: 6,
    padding: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(239,68,68,0.2)',
  },
  errorText: { color: '#FECACA', fontSize: 12 },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
    borderColor: 'rgba(197,215,255,0.15)',
  },
  input: {
    flex: 1,
    backgroundColor: BRAND_COLORS.navySecondary,
    color: '#FFF',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    maxHeight: 110,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: BRAND_COLORS.electricBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
