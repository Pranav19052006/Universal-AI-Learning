import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type NotificationCategoryCode,
  type NotificationDTO,
} from '@universal-ai-learning/shared';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StudentText } from '../../src/components/StudentText';
import { MobileApiError } from '../../src/lib/apiClient';
import { mobileEngagementApi } from '../../src/lib/engagementApi';

const CATEGORIES: Array<{ code?: NotificationCategoryCode; label: string }> = [
  { label: 'All' },
  { code: 'STUDY_REMINDER', label: 'Study' },
  { code: 'REVISION_REMINDER', label: 'Revision' },
  { code: 'EXAM_COUNTDOWN', label: 'Exam' },
  { code: 'MILESTONE', label: 'Milestone' },
  { code: 'ANNOUNCEMENT', label: 'News' },
];

function mapWebDeepLinkToMobileRoute(deepLink: string | null): string {
  if (!deepLink) return '/(app)/notifications';
  if (deepLink.startsWith('/planner')) return '/(app)/(tabs)/planner';
  if (deepLink.startsWith('/motivation/achievements')) return '/(app)/achievements';
  if (deepLink.startsWith('/motivation')) return '/(app)/motivation';
  if (deepLink.startsWith('/support')) return '/(app)/support-tickets';
  if (deepLink.startsWith('/exams')) return '/(app)/(tabs)/practice';
  if (deepLink.startsWith('/ai')) return '/(app)/(tabs)/learn';
  return '/(app)/(tabs)/home';
}

export default function MobileNotificationsScreen() {
  const router = useRouter();
  const [items, setItems] = useState<NotificationDTO[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [selectedCat, setSelectedCat] = useState<NotificationCategoryCode | undefined>();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await mobileEngagementApi.listNotifications(selectedCat, false);
        setItems(res.items);
        setUnreadCount(res.unreadCount);
      } catch (err) {
        setError(
          err instanceof MobileApiError
            ? err.message
            : 'Unable to sync notifications.',
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedCat],
  );

  useEffect(() => {
    void loadNotifications(false);
  }, [loadNotifications]);

  async function handleMarkRead(item: NotificationDTO) {
    try {
      await mobileEngagementApi.markAsRead(item.id);
      await loadNotifications(false);
    } catch {
      // ignore
    }
  }

  async function handleMarkAllRead() {
    try {
      await mobileEngagementApi.markAllAsRead();
      await loadNotifications(false);
    } catch {
      // ignore
    }
  }

  async function handleDelete(id: string) {
    try {
      await mobileEngagementApi.deleteNotification(id);
      await loadNotifications(false);
    } catch {
      // ignore
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#FFF" />
        </Pressable>
        <View style={styles.flex}>
          <Text style={styles.title}>Notifications ({unreadCount})</Text>
        </View>
        <Pressable
          onPress={() => router.push('/(app)/notification-preferences' as never)}
          style={styles.iconBtn}
          accessibilityLabel="Push notification preferences"
        >
          <Ionicons name="options-outline" size={20} color="#FFF" />
        </Pressable>
        <Pressable
          onPress={() => router.push('/(app)/study-reminders' as never)}
          style={styles.iconBtn}
          accessibilityLabel="Study reminders"
        >
          <Ionicons name="alarm-outline" size={20} color="#FFF" />
        </Pressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterBar}
        contentContainerStyle={styles.filterContent}
      >
        {CATEGORIES.map((c) => {
          const active = selectedCat === c.code;
          return (
            <Pressable
              key={c.label}
              onPress={() => setSelectedCat(c.code)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={styles.chipText}>{c.label}</Text>
            </Pressable>
          );
        })}
        {unreadCount > 0 && (
          <Pressable onPress={() => void handleMarkAllRead()} style={styles.readAllChip}>
            <Text style={styles.chipText}>Mark all read</Text>
          </Pressable>
        )}
      </ScrollView>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadNotifications(true)}
            tintColor={BRAND_COLORS.electricBlue}
          />
        }
      >
        {loading ? (
          <ActivityIndicator color={BRAND_COLORS.electricBlue} />
        ) : error ? (
          <View style={styles.card}>
            <Text style={styles.cardBody}>{error}</Text>
          </View>
        ) : items.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>You Are Caught Up</Text>
            <Text style={styles.cardBody}>
              Study reminders, revision alerts, and platform announcements appear here.
            </Text>
          </View>
        ) : (
          items.map((item) => (
            <View
              key={item.id}
              style={[styles.card, !item.isRead && styles.cardUnread]}
            >
              <View style={styles.cardTop}>
                <Text style={styles.badge}>{item.category.replace(/_/g, ' ')}</Text>
                <Text style={styles.dateText}>
                  {new Date(item.createdAt).toLocaleDateString()}
                </Text>
              </View>
              <StudentText text={item.title} style={styles.cardTitle} inline />
              <StudentText text={item.body} style={styles.cardBody} />

              <View style={styles.actionsRow}>
                {item.deepLink && (
                  <Pressable
                    onPress={() =>
                      router.push(mapWebDeepLinkToMobileRoute(item.deepLink) as never)
                    }
                    style={styles.actionBtn}
                  >
                    <Text style={styles.actionText}>Open</Text>
                  </Pressable>
                )}
                {!item.isRead && (
                  <Pressable
                    onPress={() => void handleMarkRead(item)}
                    style={styles.actionBtn}
                  >
                    <Text style={styles.actionText}>Mark Read</Text>
                  </Pressable>
                )}
                <Pressable
                  onPress={() => void handleDelete(item.id)}
                  style={styles.deleteBtn}
                >
                  <Text style={styles.deleteText}>Delete</Text>
                </Pressable>
              </View>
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
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(197, 215, 255, 0.16)',
  },
  backBtn: { padding: 6 },
  iconBtn: {
    padding: 8,
    borderRadius: 10,
    backgroundColor: BRAND_COLORS.navySecondary,
  },
  title: { color: '#FFF', fontSize: 18, fontWeight: '700' },
  filterBar: { maxHeight: 54 },
  filterContent: { paddingHorizontal: 14, paddingVertical: 10, gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: BRAND_COLORS.navySecondary,
  },
  chipActive: { backgroundColor: BRAND_COLORS.electricBlue },
  readAllChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BRAND_COLORS.electricBlue,
  },
  chipText: { color: '#FFF', fontSize: 12, fontWeight: '600' },
  scroll: { padding: 16 },
  card: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.2)',
    marginBottom: 12,
  },
  cardUnread: { borderColor: BRAND_COLORS.electricBlue },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between' },
  badge: { color: BRAND_COLORS.electricBlue, fontSize: 10, fontWeight: '700' },
  dateText: { color: BRAND_COLORS.lightBlue, fontSize: 10 },
  cardTitle: { color: '#FFF', fontSize: 15, fontWeight: '700', marginTop: 4 },
  cardBody: { color: BRAND_COLORS.lightBlue, fontSize: 13, marginTop: 4 },
  actionsRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  actionBtn: {
    backgroundColor: BRAND_COLORS.electricBlue,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  actionText: { color: '#FFF', fontSize: 12, fontWeight: '600' },
  deleteBtn: {
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.5)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  deleteText: { color: '#FCA5A5', fontSize: 12, fontWeight: '600' },
});
