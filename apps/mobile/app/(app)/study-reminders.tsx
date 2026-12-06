import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type SmartReminderDTO,
} from '@universal-ai-learning/shared';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MobileApiError } from '../../src/lib/apiClient';
import { mobileEngagementApi } from '../../src/lib/engagementApi';

export default function MobileStudyRemindersScreen() {
  const router = useRouter();
  const [reminders, setReminders] = useState<SmartReminderDTO[]>([]);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [scheduledTime, setScheduledTime] = useState('08:00');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadReminders() {
    setLoading(true);
    setError(null);
    try {
      const list = await mobileEngagementApi.listReminders();
      setReminders(list);
    } catch (err) {
      setError(
        err instanceof MobileApiError ? err.message : 'Unable to load reminders.',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadReminders();
  }, []);

  async function handleCreate() {
    if (title.trim().length < 3 || message.trim().length < 3) {
      setError('Enter a reminder title and message.');
      return;
    }
    setError(null);
    try {
      await mobileEngagementApi.createReminder({
        reminderType: 'DAILY_SCHEDULE',
        title: title.trim(),
        message: message.trim(),
        scheduledTime,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata',
        frequency: 'DAILY',
        respectQuietHours: true,
      });
      setTitle('');
      setMessage('');
      await loadReminders();
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Create failed.');
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#FFF" />
        </Pressable>
        <Text style={styles.title}>Smart Study Reminders</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {error ? <Text style={styles.errorBox}>{error}</Text> : null}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Add Study Reminder</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Reminder Title (e.g. Evening Practice)"
            placeholderTextColor="#94A3B8"
            style={styles.input}
          />
          <TextInput
            value={message}
            onChangeText={setMessage}
            placeholder="Message"
            placeholderTextColor="#94A3B8"
            style={styles.input}
          />
          <TextInput
            value={scheduledTime}
            onChangeText={setScheduledTime}
            placeholder="Time HH:mm (08:00)"
            placeholderTextColor="#94A3B8"
            style={styles.input}
          />
          <Pressable onPress={() => void handleCreate()} style={styles.primaryBtn}>
            <Text style={styles.btnText}>Create Daily Reminder</Text>
          </Pressable>
        </View>

        {loading ? (
          <ActivityIndicator color={BRAND_COLORS.electricBlue} />
        ) : reminders.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.metaText}>No reminders configured yet.</Text>
          </View>
        ) : (
          reminders.map((r) => (
            <View key={r.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={styles.flex}>
                  <Text style={styles.badge}>
                    {r.reminderType} • {r.scheduledTime} ({r.frequency})
                  </Text>
                  <Text style={styles.cardTitle}>{r.title}</Text>
                  <Text style={styles.metaText}>{r.message}</Text>
                </View>
                <Switch
                  value={r.isEnabled}
                  onValueChange={(v) =>
                    void mobileEngagementApi.toggleReminder(r.id, v).then(loadReminders)
                  }
                />
              </View>
              <Pressable
                onPress={() =>
                  void mobileEngagementApi.deleteReminder(r.id).then(loadReminders)
                }
                style={styles.deleteBtn}
              >
                <Text style={styles.deleteText}>Delete Reminder</Text>
              </Pressable>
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
  sectionTitle: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  input: {
    backgroundColor: BRAND_COLORS.navyPrimary,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.25)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#FFF',
    fontSize: 13,
  },
  primaryBtn: {
    backgroundColor: BRAND_COLORS.electricBlue,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  btnText: { color: '#FFF', fontSize: 13, fontWeight: '700' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  badge: { color: BRAND_COLORS.electricBlue, fontSize: 10, fontWeight: '700' },
  cardTitle: { color: '#FFF', fontSize: 14, fontWeight: '700', marginTop: 2 },
  metaText: { color: BRAND_COLORS.lightBlue, fontSize: 12 },
  deleteBtn: { alignSelf: 'flex-start', paddingTop: 4 },
  deleteText: { color: '#FCA5A5', fontSize: 12, fontWeight: '600' },
  errorBox: { backgroundColor: '#7F1D1D', color: '#FEE2E2', padding: 10, borderRadius: 10 },
});
