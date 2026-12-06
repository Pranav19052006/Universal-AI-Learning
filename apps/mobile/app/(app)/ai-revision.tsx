import { Ionicons } from '@expo/vector-icons';
import { BRAND_COLORS, type RevisionItemDTO } from '@universal-ai-learning/shared';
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

export default function MobileAiRevisionScreen() {
  const router = useRouter();
  const [items, setItems] = useState<RevisionItemDTO[]>([]);
  const [focusTopic, setFocusTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    try {
      const res = await mobileAiApi.listRevisionItems();
      setItems(res.items);
    } catch {
      // ignore initial error
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function handleGenerate() {
    setLoading(true);
    setError(null);
    try {
      await mobileAiApi.generateRevisionPlan({
        focusTopic: focusTopic.trim() || undefined,
      });
      setFocusTopic('');
      await refresh();
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Revision plan generation failed.');
    } finally {
      setLoading(false);
    }
  }

  async function markStatus(id: string, status: 'REVIEWED' | 'MASTERED') {
    await mobileAiApi.updateRevisionStatus(id, status);
    await refresh();
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color="#FFF" />
          </Pressable>
          <View style={styles.flex}>
            <Text style={styles.title}>Revision Assistant</Text>
            <Text style={styles.sub}>Weak topics, formulas &amp; active review queue</Text>
          </View>
        </View>

        <View style={styles.card}>
          <TextInput
            value={focusTopic}
            onChangeText={setFocusTopic}
            placeholder="Focus topic (optional)..."
            placeholderTextColor="#7A94C9"
            style={styles.input}
          />
          <Pressable onPress={() => void handleGenerate()} style={styles.primaryBtn}>
            {loading ? <ActivityIndicator color="#FFF" size="small" /> : <Text style={styles.primaryText}>Generate Revision Plan</Text>}
          </Pressable>
        </View>

        {error && <Text style={styles.error}>{error}</Text>}

        {items.map((item) => (
          <View key={item.id} style={styles.card}>
            <Text style={styles.meta}>
              {item.itemType} • {item.status} • Priority {item.priorityScore}
            </Text>
            <StudentText text={item.title} style={styles.itemTitle} inline />
            <StudentText text={item.summary} style={styles.itemSummary} />
            <View style={styles.row}>
              <Pressable onPress={() => void markStatus(item.id, 'REVIEWED')} style={styles.btnSec}>
                <Text style={styles.btnText}>Reviewed</Text>
              </Pressable>
              <Pressable onPress={() => void markStatus(item.id, 'MASTERED')} style={styles.btnPri}>
                <Text style={styles.btnText}>Mastered</Text>
              </Pressable>
            </View>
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
  input: { backgroundColor: BRAND_COLORS.navyPrimary, color: '#FFF', borderRadius: 12, padding: 12 },
  primaryBtn: { backgroundColor: BRAND_COLORS.electricBlue, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  primaryText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
  error: { color: '#FCA5A5', fontSize: 12 },
  meta: { color: BRAND_COLORS.electricBlue, fontSize: 11, fontWeight: '700' },
  itemTitle: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  itemSummary: { color: BRAND_COLORS.lightBlue, fontSize: 12, lineHeight: 18 },
  row: { flexDirection: 'row', gap: 8 },
  btnSec: { flex: 1, backgroundColor: BRAND_COLORS.navyPrimary, borderRadius: 10, paddingVertical: 8, alignItems: 'center' },
  btnPri: { flex: 1, backgroundColor: '#059669', borderRadius: 10, paddingVertical: 8, alignItems: 'center' },
  btnText: { color: '#FFF', fontSize: 12, fontWeight: '700' },
});
