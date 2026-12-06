import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type UserSettingsDTO,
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
import {
  checkMobileApiHealth,
  getActiveMobileApiBaseUrl,
  hydrateMobileServerUrlOverride,
  MobileApiError,
  mobileApiRequest,
  setMobileServerUrlOverride,
} from '../../src/lib/apiClient';

export default function MobileSettingsScreen() {
  const router = useRouter();

  const [settings, setSettings] = useState<UserSettingsDTO>({
    reducedMotion: false,
    themePreference: 'royal_navy',
    emailNotifications: true,
    pushNotifications: true,
    studyReminders: true,
    quietHoursStart: null,
    quietHoursEnd: null,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [serverUrlInput, setServerUrlInput] = useState(getActiveMobileApiBaseUrl());
  const [healthText, setHealthText] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void hydrateMobileServerUrlOverride().then((override) => {
      if (override) setServerUrlInput(override);
    });
    mobileApiRequest<UserSettingsDTO>('/users/me/settings', { method: 'GET' })
      .then((data) => setSettings(data))
      .catch((err) =>
        setError(
          err instanceof MobileApiError
            ? err.message
            : 'Unable to load settings.',
        ),
      )
      .finally(() => setLoading(false));
  }, []);

  async function handleSaveServerUrl() {
    setError(null);
    setMessage(null);
    try {
      const active = await setMobileServerUrlOverride(serverUrlInput);
      setServerUrlInput(active);
      setMessage(`Updated sync server address to ${active}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid server URL');
    }
  }

  async function handleResetServerUrl() {
    const fallback = await setMobileServerUrlOverride(null);
    setServerUrlInput(fallback);
    setMessage(`Reset sync address to default (${fallback})`);
  }

  async function handleTestBackendHealth() {
    setHealthText('Checking connection...');
    setError(null);
    try {
      const h = await checkMobileApiHealth();
      setHealthText(
        h.status === 'ok' && h.database.connected
          ? 'Sync connection active and ready.'
          : 'Sync service is currently unreachable.',
      );
    } catch (err) {
      setHealthText(null);
      setError(
        err instanceof MobileApiError
          ? err.message
          : 'Unable to reach your sync server right now.',
      );
    }
  }

  async function patchSetting(patch: Partial<UserSettingsDTO>) {
    setMessage(null);
    setError(null);
    const optimistic = { ...settings, ...patch };
    setSettings(optimistic);
    setSaving(true);
    try {
      const updated = await mobileApiRequest<UserSettingsDTO>(
        '/users/me/settings',
        {
          method: 'PATCH',
          body: JSON.stringify(patch),
        },
      );
      setSettings(updated);
      setMessage('Preference saved.');
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#FFF" />
        </Pressable>
        <Text style={styles.title}>App Settings &amp; Privacy</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {loading ? (
          <ActivityIndicator color={BRAND_COLORS.electricBlue} />
        ) : (
          <>
            {message ? <Text style={styles.successBox}>{message}</Text> : null}
            {error ? <Text style={styles.errorBox}>{error}</Text> : null}

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Notification Preferences</Text>
              <View style={styles.row}>
                <Text style={styles.rowLabel}>Push Notifications</Text>
                <Switch
                  value={settings.pushNotifications}
                  onValueChange={(v) => void patchSetting({ pushNotifications: v })}
                  disabled={saving}
                />
              </View>
              <View style={styles.row}>
                <Text style={styles.rowLabel}>Email Notifications</Text>
                <Switch
                  value={settings.emailNotifications}
                  onValueChange={(v) => void patchSetting({ emailNotifications: v })}
                  disabled={saving}
                />
              </View>
              <View style={styles.row}>
                <Text style={styles.rowLabel}>Daily Study Reminders</Text>
                <Switch
                  value={settings.studyReminders}
                  onValueChange={(v) => void patchSetting({ studyReminders: v })}
                  disabled={saving}
                />
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Accessibility &amp; Theme</Text>
              <View style={styles.row}>
                <Text style={styles.rowLabel}>Reduced Motion</Text>
                <Switch
                  value={settings.reducedMotion}
                  onValueChange={(v) => void patchSetting({ reducedMotion: v })}
                  disabled={saving}
                />
              </View>
              <View style={styles.themeRow}>
                <Pressable
                  onPress={() => void patchSetting({ themePreference: 'royal_navy' })}
                  style={[
                    styles.themeChip,
                    settings.themePreference === 'royal_navy' && styles.themeActive,
                  ]}
                >
                  <Text style={styles.themeText}>Royal Navy (#071B45)</Text>
                </Pressable>
                <Pressable
                  onPress={() => void patchSetting({ themePreference: 'high_contrast' })}
                  style={[
                    styles.themeChip,
                    settings.themePreference === 'high_contrast' && styles.themeActive,
                  ]}
                >
                  <Text style={styles.themeText}>High Contrast</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Workspace Sync Connection</Text>
              <Text style={styles.body}>
                Set your custom local network address if connecting from a phone on the same Wi-Fi network.
              </Text>
              <TextInput
                value={serverUrlInput}
                onChangeText={setServerUrlInput}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="http://10.0.2.2:5000/api/v1"
                placeholderTextColor="#94A3B8"
                style={styles.urlInput}
              />
              <View style={styles.themeRow}>
                <Pressable
                  onPress={() => void handleSaveServerUrl()}
                  style={[styles.themeChip, styles.themeActive]}
                >
                  <Text style={styles.themeText}>Save URL</Text>
                </Pressable>
                <Pressable
                  onPress={() => void handleResetServerUrl()}
                  style={styles.themeChip}
                >
                  <Text style={styles.themeText}>Use Default</Text>
                </Pressable>
                <Pressable
                  onPress={() => void handleTestBackendHealth()}
                  style={styles.themeChip}
                >
                  <Text style={styles.themeText}>Check Connection</Text>
                </Pressable>
              </View>
              {healthText ? (
                <Text style={[styles.body, { marginTop: 8, color: '#86EFAC' }]}>
                  {healthText}
                </Text>
              ) : null}
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Privacy &amp; Device Workspace</Text>
              <Text style={styles.body}>
                No account or login is required. Each device receives a private encrypted
                X-Device-Id stored in Android Expo SecureStore, keeping your uploaded
                study materials isolated on the backend while your study tracker,
                streaks, mistakes &amp; weekly tests stay saved locally on this device
                (with manual JSON export/restore available in Profile).
              </Text>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BRAND_COLORS.navyPrimary },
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
  scroll: { padding: 18, paddingBottom: 32 },
  card: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.2)',
    marginBottom: 14,
  },
  sectionTitle: { color: '#FFF', fontSize: 15, fontWeight: '700', marginBottom: 10 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  rowLabel: { color: BRAND_COLORS.lightBlue, fontSize: 14 },
  themeRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
  themeChip: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.3)',
    paddingVertical: 10,
    alignItems: 'center',
  },
  themeActive: {
    backgroundColor: BRAND_COLORS.electricBlue,
    borderColor: BRAND_COLORS.electricBlue,
  },
  themeText: { color: '#FFF', fontSize: 12, fontWeight: '600' },
  body: { color: BRAND_COLORS.lightBlue, fontSize: 13, lineHeight: 19 },
  urlInput: {
    backgroundColor: BRAND_COLORS.navyPrimary,
    borderWidth: 1,
    borderColor: '#334E8C',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#FFF',
    marginTop: 10,
  },
  successBox: {
    backgroundColor: '#D1FAE5',
    color: '#065F46',
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
  errorBox: {
    backgroundColor: '#FEE2E2',
    color: '#991B1B',
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
  logoutBtn: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.5)',
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutText: { color: '#FCA5A5', fontWeight: '700' },
});
