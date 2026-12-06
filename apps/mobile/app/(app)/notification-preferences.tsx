import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type NotificationDeviceDTO,
  type NotificationPreferenceDTO,
  type PushConfigurationStatusDTO,
} from '@universal-ai-learning/shared';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  PermissionsAndroid,
  Platform,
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

export default function MobileNotificationPreferencesScreen() {
  const router = useRouter();
  const [pref, setPref] = useState<NotificationPreferenceDTO | null>(null);
  const [pushStatus, setPushStatus] = useState<PushConfigurationStatusDTO | null>(null);
  const [devices, setDevices] = useState<NotificationDeviceDTO[]>([]);
  const [permissionState, setPermissionState] = useState<string>('not_requested');
  const [tokenInput, setTokenInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const [p, status, devs] = await Promise.all([
        mobileEngagementApi.getPreferences(),
        mobileEngagementApi.getPushStatus(),
        mobileEngagementApi.listDevices(),
      ]);
      setPref(p);
      setPushStatus(status);
      setDevices(devs);
    } catch (err) {
      setError(
        err instanceof MobileApiError
          ? err.message
          : 'Unable to load notification preferences.',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function updatePref(patch: Partial<NotificationPreferenceDTO>) {
    if (!pref) return;
    setMessage(null);
    setError(null);
    const prev = pref;
    setPref({ ...pref, ...patch });
    try {
      const updated = await mobileEngagementApi.updatePreferences(patch);
      setPref(updated);
      setMessage('Preferences updated.');
    } catch (err) {
      setPref(prev);
      setError(err instanceof MobileApiError ? err.message : 'Save failed.');
    }
  }

  async function handleRequestAndroidPermission() {
    setError(null);
    if (Platform.OS !== 'android') {
      setPermissionState('not_android');
      return;
    }
    if (Platform.Version < 33) {
      setPermissionState('granted_legacy');
      setMessage('Android notifications permitted for OS < 13.');
      return;
    }
    if (permissionState === 'denied') {
      setError(
        'Push notification permission was denied. Enable notifications in Android Settings > Apps.',
      );
      return;
    }
    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    );
    if (result === PermissionsAndroid.RESULTS.GRANTED) {
      setPermissionState('granted');
      setMessage('Android notification permission granted.');
    } else {
      setPermissionState('denied');
      setError('Permission denied. You can enable it later in Android Settings.');
    }
  }

  async function handleRegisterDevice() {
    if (tokenInput.trim().length < 12) {
      setError('Enter a valid FCM device token (at least 12 characters).');
      return;
    }
    setError(null);
    try {
      await mobileEngagementApi.registerAndroidDevice(
        tokenInput.trim(),
        `Android ${Platform.Version}`,
      );
      setTokenInput('');
      setMessage('Android push device registered.');
      await loadAll();
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Registration failed.');
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#FFF" />
        </Pressable>
        <Text style={styles.title}>Push &amp; Notification Preferences</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {message ? <Text style={styles.successBox}>{message}</Text> : null}
        {error ? <Text style={styles.errorBox}>{error}</Text> : null}

        {loading || !pref ? (
          <ActivityIndicator color={BRAND_COLORS.electricBlue} />
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Delivery Channels</Text>
              <View style={styles.row}>
                <Text style={styles.label}>Push Notifications (FCM)</Text>
                <Switch
                  value={pref.pushEnabled}
                  onValueChange={(v) => void updatePref({ pushEnabled: v })}
                />
              </View>
              <View style={styles.row}>
                <Text style={styles.label}>Email Notifications</Text>
                <Switch
                  value={pref.emailEnabled}
                  onValueChange={(v) => void updatePref({ emailEnabled: v })}
                />
              </View>
              <View style={styles.row}>
                <Text style={styles.label}>Weekly Progress Reports</Text>
                <Switch
                  value={pref.weeklyReportEnabled}
                  onValueChange={(v) => void updatePref({ weeklyReportEnabled: v })}
                />
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Quiet Hours &amp; Timezone</Text>
              <Text style={styles.metaText}>
                Timezone: {pref.timezone} • Reminder Time: {pref.preferredReminderTime}
              </Text>
              <View style={styles.twoCol}>
                <TextInput
                  value={pref.quietHoursStart ?? ''}
                  onChangeText={(v) =>
                    setPref({ ...pref, quietHoursStart: v || null })
                  }
                  placeholder="Start (e.g. 22:00)"
                  placeholderTextColor="#94A3B8"
                  style={[styles.input, styles.flex]}
                />
                <TextInput
                  value={pref.quietHoursEnd ?? ''}
                  onChangeText={(v) => setPref({ ...pref, quietHoursEnd: v || null })}
                  placeholder="End (e.g. 06:30)"
                  placeholderTextColor="#94A3B8"
                  style={[styles.input, styles.flex]}
                />
              </View>
              <Pressable
                onPress={() =>
                  void updatePref({
                    quietHoursStart: pref.quietHoursStart,
                    quietHoursEnd: pref.quietHoursEnd,
                  })
                }
                style={styles.primaryBtn}
              >
                <Text style={styles.btnText}>Save Quiet Hours</Text>
              </Pressable>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Android Push &amp; Firebase Status</Text>
              <Text style={styles.metaText}>
                FCM Server Config:{' '}
                {pushStatus?.firebaseConfigured
                  ? 'Configured (FCM HTTP v1)'
                  : 'Not Configured on Server'}
              </Text>
              <Text style={styles.metaText}>
                OS Permission State: {permissionState}
              </Text>
              <Pressable
                onPress={() => void handleRequestAndroidPermission()}
                style={styles.secondaryBtn}
              >
                <Text style={styles.btnText}>Request Android Notification Permission</Text>
              </Pressable>

              <TextInput
                value={tokenInput}
                onChangeText={setTokenInput}
                placeholder="Android FCM device token"
                placeholderTextColor="#94A3B8"
                style={styles.input}
              />
              <Pressable onPress={() => void handleRegisterDevice()} style={styles.primaryBtn}>
                <Text style={styles.btnText}>Register Device Token</Text>
              </Pressable>

              {devices.map((d) => (
                <View key={d.id} style={styles.deviceRow}>
                  <View>
                    <Text style={styles.label}>
                      {d.platform} ({d.isActive ? 'Active' : 'Inactive'})
                    </Text>
                    <Text style={styles.metaText}>{d.deviceTokenMasked}</Text>
                  </View>
                  {d.isActive && (
                    <Pressable
                      onPress={() => void mobileEngagementApi.removeDevice(d.id).then(loadAll)}
                    >
                      <Text style={styles.removeText}>Revoke</Text>
                    </Pressable>
                  )}
                </View>
              ))}
            </View>
          </>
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
  scroll: { padding: 16, gap: 14 },
  card: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.2)',
    gap: 10,
  },
  sectionTitle: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { color: '#FFF', fontSize: 13, fontWeight: '600' },
  metaText: { color: BRAND_COLORS.lightBlue, fontSize: 12 },
  twoCol: { flexDirection: 'row', gap: 10 },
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
  secondaryBtn: {
    backgroundColor: BRAND_COLORS.navyPrimary,
    borderWidth: 1,
    borderColor: BRAND_COLORS.electricBlue,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  btnText: { color: '#FFF', fontSize: 13, fontWeight: '700' },
  deviceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(197, 215, 255, 0.12)',
  },
  removeText: { color: '#FCA5A5', fontSize: 12, fontWeight: '700' },
  successBox: { backgroundColor: '#065F46', color: '#D1FAE5', padding: 10, borderRadius: 10 },
  errorBox: { backgroundColor: '#7F1D1D', color: '#FEE2E2', padding: 10, borderRadius: 10 },
});
