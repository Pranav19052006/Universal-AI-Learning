import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type SupportTicketDTO,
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
import { MobileApiError } from '../../src/lib/apiClient';
import { mobileEngagementApi } from '../../src/lib/engagementApi';

export default function MobileSupportTicketsScreen() {
  const router = useRouter();
  const [tickets, setTickets] = useState<SupportTicketDTO[]>([]);
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadTickets() {
    setLoading(true);
    setError(null);
    try {
      const list = await mobileEngagementApi.listSupportTickets();
      setTickets(list);
    } catch (err) {
      setError(
        err instanceof MobileApiError ? err.message : 'Unable to load ticket history.',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadTickets();
  }, []);

  async function handleReply(ticketId: string) {
    const msg = (replyText[ticketId] ?? '').trim();
    if (msg.length < 2) return;
    try {
      await mobileEngagementApi.replySupportTicket(ticketId, msg);
      setReplyText((prev) => ({ ...prev, [ticketId]: '' }));
      await loadTickets();
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Reply failed.');
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#FFF" />
        </Pressable>
        <Text style={styles.title}>My Support Tickets</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {error ? <Text style={styles.errorBox}>{error}</Text> : null}

        {loading ? (
          <ActivityIndicator color={BRAND_COLORS.electricBlue} />
        ) : tickets.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.heading}>No Support Tickets Yet</Text>
            <Text style={styles.body}>
              Submitted technical or academic issue tickets will appear here.
            </Text>
          </View>
        ) : (
          tickets.map((t) => (
            <View key={t.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.badge}>
                  {t.ticketNumber} • {t.category}
                </Text>
                <Text style={styles.statusText}>{t.status.replace(/_/g, ' ')}</Text>
              </View>
              <Text style={styles.heading}>{t.subject}</Text>
              <Text style={styles.body}>{t.description}</Text>

              {t.responses.map((r) => (
                <View key={r.id} style={styles.replyBox}>
                  <Text style={styles.replyAuthor}>
                    {r.authorName ?? r.authorRole} ({r.authorRole})
                  </Text>
                  <Text style={styles.replyBody}>{r.message}</Text>
                </View>
              ))}

              {t.status !== 'CLOSED' && (
                <View style={styles.replyRow}>
                  <TextInput
                    value={replyText[t.id] ?? ''}
                    onChangeText={(v) =>
                      setReplyText((prev) => ({ ...prev, [t.id]: v }))
                    }
                    placeholder="Add reply..."
                    placeholderTextColor="#94A3B8"
                    style={[styles.input, styles.flex]}
                  />
                  <Pressable
                    onPress={() => void handleReply(t.id)}
                    style={styles.sendBtn}
                  >
                    <Text style={styles.sendText}>Send</Text>
                  </Pressable>
                </View>
              )}
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BRAND_COLORS.navyPrimary },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(197, 215, 255, 0.16)',
  },
  backBtn: { padding: 6 },
  title: { color: '#FFF', fontSize: 18, fontWeight: '700' },
  scroll: { padding: 16, gap: 12 },
  card: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.2)',
    gap: 8,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between' },
  badge: { color: BRAND_COLORS.electricBlue, fontSize: 10, fontWeight: '700' },
  statusText: { color: '#34D399', fontSize: 10, fontWeight: '700' },
  heading: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  body: { color: BRAND_COLORS.lightBlue, fontSize: 13 },
  replyBox: {
    backgroundColor: BRAND_COLORS.navyPrimary,
    borderRadius: 10,
    padding: 10,
    gap: 3,
  },
  replyAuthor: { color: BRAND_COLORS.electricBlue, fontSize: 11, fontWeight: '700' },
  replyBody: { color: '#FFF', fontSize: 12 },
  replyRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  input: {
    backgroundColor: BRAND_COLORS.navyPrimary,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.25)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: '#FFF',
    fontSize: 13,
  },
  sendBtn: {
    backgroundColor: BRAND_COLORS.electricBlue,
    borderRadius: 10,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  sendText: { color: '#FFF', fontSize: 12, fontWeight: '700' },
  errorBox: { backgroundColor: '#7F1D1D', color: '#FEE2E2', padding: 10, borderRadius: 10 },
});
