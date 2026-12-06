import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type MindMapDTO,
  type MindMapNode,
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

function MobileMindMapNodeView({
  node,
  collapsed,
  onToggle,
  onRegen,
  depth = 0,
}: {
  node: MindMapNode;
  collapsed: Record<string, boolean>;
  onToggle: (id: string) => void;
  onRegen: (id: string) => void;
  depth?: number;
}) {
  const hasChildren = (node.children?.length ?? 0) > 0;
  const isCollapsed = Boolean(collapsed[node.id]);

  return (
    <View style={[styles.branchWrap, depth > 0 && styles.branchIndent]}>
      <View style={styles.nodeCard}>
        <View style={styles.nodeHeader}>
          {hasChildren && (
            <Pressable onPress={() => onToggle(node.id)} style={styles.toggleBtn}>
              <Ionicons
                name={isCollapsed ? 'chevron-forward' : 'chevron-down'}
                size={15}
                color="#FFF"
              />
            </Pressable>
          )}
          <StudentText text={node.label} style={styles.nodeLabel} inline />
          {depth > 0 && (
            <Pressable onPress={() => onRegen(node.id)} style={styles.regenBtn}>
              <Text style={styles.regenText}>Regenerate</Text>
            </Pressable>
          )}
        </View>
        {node.summary ? <StudentText text={node.summary} style={styles.nodeSummary} /> : null}
        {node.formula ? (
          <StudentText
            text={`Formula: ${node.formula}`}
            style={styles.nodeFormula}
            inline
          />
        ) : null}
      </View>

      {hasChildren &&
        !isCollapsed &&
        node.children.map((child) => (
          <MobileMindMapNodeView
            key={child.id}
            node={child}
            collapsed={collapsed}
            onToggle={onToggle}
            onRegen={onRegen}
            depth={depth + 1}
          />
        ))}
    </View>
  );
}

export default function MobileAiMindMapsScreen() {
  const router = useRouter();
  const [maps, setMaps] = useState<MindMapDTO[]>([]);
  const [selected, setSelected] = useState<MindMapDTO | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [topicPrompt, setTopicPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    try {
      const list = await mobileAiApi.listMindMaps();
      setMaps(list);
      if (list.length > 0 && !selected) setSelected(list[0]);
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
      const res = await mobileAiApi.generateMindMap({
        topicPrompt: topicPrompt.trim(),
        maxDepth: 3,
      });
      setSelected(res.mindMap);
      setCollapsed({});
      setTopicPrompt('');
      await refresh();
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Failed to generate map.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRegenBranch(nodeId: string) {
    if (!selected) return;
    setLoading(true);
    try {
      const res = await mobileAiApi.regenerateMindMapBranch(selected.id, nodeId);
      setSelected(res.mindMap);
      await refresh();
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Branch update failed.');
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
            <Text style={styles.title}>AI Mind Maps</Text>
            <Text style={styles.sub}>Collapsible hierarchical concept trees</Text>
          </View>
        </View>

        <View style={styles.card}>
          <TextInput
            value={topicPrompt}
            onChangeText={setTopicPrompt}
            placeholder="Concept or chapter to visualize..."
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
              <Text style={styles.primaryText}>Generate Mind Map</Text>
            )}
          </Pressable>
        </View>

        {error && <Text style={styles.errorText}>{error}</Text>}

        {maps.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {maps.map((m) => (
              <Pressable
                key={m.id}
                onPress={() => {
                  setSelected(m);
                  setCollapsed({});
                }}
                style={[styles.pill, selected?.id === m.id && styles.pillActive]}
              >
                <Text style={styles.pillText}>{m.title}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

        {selected && (
          <MobileMindMapNodeView
            node={selected.rootNode}
            collapsed={collapsed}
            onToggle={(id) => setCollapsed((p) => ({ ...p, [id]: !p[id] }))}
            onRegen={(id) => void handleRegenBranch(id)}
          />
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
  primaryBtn: {
    backgroundColor: BRAND_COLORS.electricBlue,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
  errorText: { color: '#FCA5A5', fontSize: 12 },
  row: { gap: 8 },
  pill: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  pillActive: { backgroundColor: BRAND_COLORS.electricBlue },
  pillText: { color: '#FFF', fontSize: 11, fontWeight: '600' },
  branchWrap: { gap: 8 },
  branchIndent: { marginLeft: 14, borderLeftWidth: 1, borderColor: 'rgba(59,130,246,0.45)', paddingLeft: 10 },
  nodeCard: { backgroundColor: BRAND_COLORS.navySecondary, borderRadius: 12, padding: 12, gap: 4 },
  nodeHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  toggleBtn: { backgroundColor: BRAND_COLORS.navyPrimary, borderRadius: 6, padding: 4 },
  nodeLabel: { color: '#FFF', fontSize: 14, fontWeight: '700', flex: 1 },
  regenBtn: { borderWidth: 1, borderColor: BRAND_COLORS.electricBlue, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  regenText: { color: BRAND_COLORS.lightBlue, fontSize: 10, fontWeight: '600' },
  nodeSummary: { color: BRAND_COLORS.lightBlue, fontSize: 12 },
  nodeFormula: { color: '#93C5FD', fontSize: 12, fontWeight: '600' },
});
