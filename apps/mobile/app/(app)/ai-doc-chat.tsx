import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type AIConversationDTO,
  type LearningResourceDTO,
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
import { MobileApiError, mobileApiRequest } from '../../src/lib/apiClient';

export default function MobileAiDocChatScreen() {
  const router = useRouter();
  const [resources, setResources] = useState<LearningResourceDTO[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [conversation, setConversation] = useState<AIConversationDTO | null>(null);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    mobileApiRequest<LearningResourceDTO[]>('/resources?limit=25', { method: 'GET' })
      .then((list) => {
        setResources(list);
        if (list.length > 0) setSelectedIds([list[0].id]);
      })
      .catch(() => setResources([]));
  }, []);

  function toggleResource(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id)
        ? prev.filter((item) => item !== id)
        : prev.length < 5
          ? [...prev, id]
          : prev,
    );
  }

  async function askDoc() {
    if (!question.trim() || selectedIds.length === 0) return;
    setLoading(true);
    setError(null);
    try {
      const res = await mobileAiApi.askDocumentChat({
        conversationId: conversation?.id ?? null,
        resourceIds: selectedIds,
        question: question.trim(),
      });
      setConversation(res.conversation);
      setQuestion('');
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Document chat failed.');
    } finally {
      setLoading(false);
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
            <Text style={styles.title}>Document Q&amp;A (RAG)</Text>
            <Text style={styles.sub}>Ask across uploaded PDFs with page citations</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.secLabel}>Select Resources ({selectedIds.length}/5)</Text>
          {resources.length === 0 ? (
            <Text style={styles.empty}>Upload resources in Resource Library first.</Text>
          ) : (
            resources.map((r) => {
              const selected = selectedIds.includes(r.id);
              return (
                <Pressable
                  key={r.id}
                  onPress={() => toggleResource(r.id)}
                  style={[styles.resRow, selected && styles.resSelected]}
                >
                  <Text style={styles.resTitle}>{r.title}</Text>
                  <Text style={styles.resMeta}>{r.resourceType}</Text>
                </Pressable>
              );
            })
          )}
        </View>

        {error && <Text style={styles.error}>{error}</Text>}

        <View style={styles.card}>
          <TextInput
            value={question}
            onChangeText={setQuestion}
            placeholder="Ask a question grounded in selected docs..."
            placeholderTextColor="#7A94C9"
            style={styles.input}
          />
          <Pressable
            onPress={() => void askDoc()}
            disabled={loading || selectedIds.length === 0 || !question.trim()}
            style={styles.primaryBtn}
          >
            {loading ? <ActivityIndicator color="#FFF" size="small" /> : <Text style={styles.primaryText}>Ask Documents</Text>}
          </Pressable>
        </View>

        {(conversation?.messages ?? []).map((msg) => (
          <View key={msg.id} style={styles.msgCard}>
            <Text style={styles.role}>{msg.role}</Text>
            <StudentText text={msg.content} style={styles.msgBody} />
            {msg.citations?.map((c, idx) => (
              <Text key={`${c.resourceId}-${idx}`} style={styles.citation}>
                Cited: {c.resourceTitle} (Page {c.pageNumber})
              </Text>
            ))}
          </View>
        ))}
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
  card: { backgroundColor: BRAND_COLORS.navySecondary, borderRadius: 16, padding: 14, gap: 8 },
  secLabel: { color: '#FFF', fontSize: 13, fontWeight: '700' },
  empty: { color: BRAND_COLORS.lightBlue, fontSize: 12 },
  resRow: { borderRadius: 10, backgroundColor: BRAND_COLORS.navyPrimary, padding: 10, flexDirection: 'row', justifyContent: 'space-between' },
  resSelected: { borderWidth: 1, borderColor: BRAND_COLORS.electricBlue },
  resTitle: { color: '#FFF', fontSize: 13, fontWeight: '600', flex: 1 },
  resMeta: { color: BRAND_COLORS.lightBlue, fontSize: 11 },
  input: { backgroundColor: BRAND_COLORS.navyPrimary, color: '#FFF', borderRadius: 12, padding: 12 },
  primaryBtn: { backgroundColor: BRAND_COLORS.electricBlue, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  primaryText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
  error: { color: '#FCA5A5', fontSize: 12 },
  msgCard: { backgroundColor: BRAND_COLORS.navySecondary, borderRadius: 14, padding: 14, gap: 6 },
  role: { color: BRAND_COLORS.electricBlue, fontSize: 10, fontWeight: '800' },
  msgBody: { color: '#FFF', fontSize: 13, lineHeight: 19 },
  citation: { color: '#93C5FD', fontSize: 11 },
});
