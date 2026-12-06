import { Ionicons } from '@expo/vector-icons';
import { BRAND_COLORS, LearnerCategory } from '@universal-ai-learning/shared';
import * as ImagePicker from 'expo-image-picker';
import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMobileAuth } from '../../../src/context/AuthContext';
import {
  API_BASE_URL,
  MobileApiError,
  mobileApiRequest,
} from '../../../src/lib/apiClient';
import {
  exportMobileStudyBackupJson,
  importMobileStudyBackupJson,
} from '../../../src/lib/localStudyTracker';

const SERVER_ORIGIN = API_BASE_URL.replace(/\/api\/v1$/, '');

export default function MobileTabProfileScreen() {
  const { profile, updateProfile, refreshProfile } = useMobileAuth();
  const router = useRouter();

  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [preferredLanguage, setPreferredLanguage] = useState(
    profile?.preferredLanguage ?? 'English',
  );
  const [educationLevel, setEducationLevel] = useState(
    profile?.educationLevel ?? '',
  );
  const [institution, setInstitution] = useState(profile?.institution ?? '');
  const [interests, setInterests] = useState(
    profile?.learningInterests.join(', ') ?? '',
  );
  const [targetExamName, setTargetExamName] = useState(
    profile?.targetExamName ?? '',
  );
  const [studyGoals, setStudyGoals] = useState(profile?.studyGoals ?? '');
  const [dailyMinutes, setDailyMinutes] = useState(
    String(profile?.dailyStudyMinutes ?? 60),
  );
  const [learnerCategory, setLearnerCategory] = useState<string>(
    profile?.learnerCategory ?? '',
  );

  const [backupJsonInput, setBackupJsonInput] = useState('');
  const [backupStatus, setBackupStatus] = useState<string | null>(null);

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSaveProfile() {
    setError(null);
    setMessage(null);
    setSaving(true);
    try {
      await updateProfile({
        fullName: fullName.trim(),
        preferredLanguage: preferredLanguage.trim(),
        educationLevel: educationLevel.trim() || null,
        institution: institution.trim() || null,
        learningInterests: interests
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        learnerCategory: (learnerCategory || null) as LearnerCategory | null,
        targetExamName: targetExamName.trim() || null,
        studyGoals: studyGoals.trim() || null,
        dailyStudyMinutes: Math.max(10, Number(dailyMinutes) || 60),
      });
      setMessage('Profile updated successfully.');
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Update failed');
    } finally {
      setSaving(false);
    }
  }

  async function handlePickAvatar() {
    setError(null);
    setMessage(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError('Media library permission is required to upload a profile photo.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (result.canceled || !result.assets[0]) return;

    const asset = result.assets[0];
    const formData = new FormData();
    formData.append('image', {
      uri: asset.uri,
      name: asset.fileName ?? 'avatar.jpg',
      type: asset.mimeType ?? 'image/jpeg',
    } as unknown as Blob);

    setSaving(true);
    try {
      await mobileApiRequest('/users/me/profile-image', {
        method: 'POST',
        body: formData,
      });
      await refreshProfile();
      setMessage('Profile image uploaded.');
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Upload failed');
    } finally {
      setSaving(false);
    }
  }

  async function handleExportBackup() {
    setBackupStatus(null);
    const json = exportMobileStudyBackupJson();
    await Share.share({
      title: 'UNIVERSAL AI LEARNING — Local Study Backup JSON',
      message: json,
    });
    setBackupStatus('Prepared local study backup JSON for sharing/saving.');
  }

  async function handleRestoreBackup() {
    if (!backupJsonInput.trim()) {
      setBackupStatus('Paste a valid backup JSON string first.');
      return;
    }
    const res = await importMobileStudyBackupJson(backupJsonInput.trim());
    setBackupStatus(res.message);
    if (res.ok) setBackupJsonInput('');
  }

  const avatarUri = profile?.avatarUrl
    ? profile.avatarUrl.startsWith('http')
      ? profile.avatarUrl
      : `${SERVER_ORIGIN}${profile.avatarUrl}`
    : null;

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.topBar}>
            <Text style={styles.screenTitle}>Profile &amp; Settings</Text>
            <Link href="/(app)/settings" asChild>
              <Pressable style={styles.settingsBtn} accessibilityLabel="Open settings">
                <Ionicons name="settings-outline" size={20} color="#FFF" />
              </Pressable>
            </Link>
          </View>

          <View style={styles.avatarRow}>
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarInitial}>
                  {(profile?.fullName?.[0] ?? 'U').toUpperCase()}
                </Text>
              </View>
            )}
            <View style={styles.flex}>
              <Text style={styles.userEmail}>{profile?.fullName ?? 'Student Learner'}</Text>
              <Text style={styles.userRole}>
                Instant Device-Local Workspace (No Login Required)
              </Text>
              <Pressable onPress={handlePickAvatar} style={styles.photoBtn}>
                <Text style={styles.photoBtnText}>Change Profile Photo</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.verifyRow}>
            <Pressable
              onPress={() => router.push('/(app)/study-tracker' as never)}
              style={styles.verifyChip}
            >
              <Text style={styles.verifyText}>Open Study Tracker</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/(app)/weekly-test' as never)}
              style={styles.verifyChip}
            >
              <Text style={styles.verifyText}>7-Day Weekly Test</Text>
            </Pressable>
          </View>

          <View style={styles.card}>
            {message ? <Text style={styles.successBox}>{message}</Text> : null}
            {error ? <Text style={styles.errorBox}>{error}</Text> : null}

            <Text style={styles.label}>Full Name</Text>
            <TextInput value={fullName} onChangeText={setFullName} style={styles.input} />

            <Text style={styles.label}>Preferred Language</Text>
            <TextInput
              value={preferredLanguage}
              onChangeText={setPreferredLanguage}
              style={styles.input}
            />

            <Text style={styles.label}>Learner Category</Text>
            <TextInput
              value={learnerCategory}
              onChangeText={setLearnerCategory}
              autoCapitalize="characters"
              style={styles.input}
            />

            <Text style={styles.label}>Education Level</Text>
            <TextInput
              value={educationLevel}
              onChangeText={setEducationLevel}
              style={styles.input}
            />

            <Text style={styles.label}>Institution</Text>
            <TextInput
              value={institution}
              onChangeText={setInstitution}
              style={styles.input}
            />

            <Text style={styles.label}>Learning Interests</Text>
            <TextInput
              value={interests}
              onChangeText={setInterests}
              style={styles.input}
            />

            <Text style={styles.label}>Target Examination</Text>
            <TextInput
              value={targetExamName}
              onChangeText={setTargetExamName}
              style={styles.input}
            />

            <Text style={styles.label}>Study Goals</Text>
            <TextInput
              value={studyGoals}
              onChangeText={setStudyGoals}
              multiline
              style={[styles.input, styles.multiline]}
            />

            <Text style={styles.label}>Daily Study Minutes</Text>
            <TextInput
              value={dailyMinutes}
              onChangeText={setDailyMinutes}
              keyboardType="number-pad"
              style={styles.input}
            />

            <Pressable onPress={handleSaveProfile} disabled={saving} style={styles.primaryBtn}>
              {saving ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.btnText}>Save Profile Changes</Text>
              )}
            </Pressable>
          </View>

          <View style={[styles.card, styles.mt]}>
            <Text style={styles.sectionTitle}>Local Study Backup (JSON)</Text>
            <Text style={styles.userRole}>
              Progress, streaks, mistake notebook &amp; weekly tests are stored locally on
              this device (no automatic cloud sync without accounts). Export JSON to back up
              manually.
            </Text>
            {backupStatus ? <Text style={styles.successBox}>{backupStatus}</Text> : null}

            <Pressable
              onPress={() => void handleExportBackup()}
              style={[styles.primaryBtn, { marginBottom: 12 }]}
            >
              <Text style={styles.btnText}>Export Study Backup (JSON)</Text>
            </Pressable>

            <Text style={styles.label}>Restore from Backup JSON</Text>
            <TextInput
              value={backupJsonInput}
              onChangeText={setBackupJsonInput}
              multiline
              placeholder="Paste exported backup JSON here..."
              placeholderTextColor="#94A3B8"
              style={[styles.input, styles.multiline]}
            />
            <Pressable
              onPress={() => void handleRestoreBackup()}
              style={[styles.darkBtn, { marginBottom: 12 }]}
            >
              <Text style={styles.btnText}>Restore Backup JSON</Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/(app)/notification-preferences' as never)}
              style={[styles.darkBtn, { marginBottom: 10 }]}
            >
              <Text style={styles.btnText}>Push Notifications &amp; Reminders</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/(app)/support' as never)}
              style={styles.darkBtn}
            >
              <Text style={styles.btnText}>Student Support Centre</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BRAND_COLORS.navyPrimary },
  flex: { flex: 1 },
  scroll: { padding: 18, paddingBottom: 40 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  screenTitle: { color: '#FFF', fontSize: 22, fontWeight: '800' },
  settingsBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: BRAND_COLORS.navySecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 14,
  },
  avatarImg: { width: 68, height: 68, borderRadius: 34 },
  avatarFallback: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: BRAND_COLORS.navySecondary,
    borderWidth: 2,
    borderColor: BRAND_COLORS.electricBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: { color: '#FFF', fontSize: 24, fontWeight: '700' },
  userEmail: { color: '#FFF', fontSize: 14, fontWeight: '600' },
  userRole: { color: BRAND_COLORS.lightBlue, fontSize: 12, marginTop: 2 },
  photoBtn: {
    backgroundColor: BRAND_COLORS.electricBlue,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignSelf: 'flex-start',
    marginTop: 8,
  },
  photoBtnText: { color: '#FFF', fontWeight: '600', fontSize: 12 },
  verifyRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  verifyChip: {
    flex: 1,
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.2)',
  },
  verifyText: { color: BRAND_COLORS.lightBlue, fontSize: 12, fontWeight: '600' },
  card: { backgroundColor: '#F4F8FF', borderRadius: 20, padding: 18 },
  mt: { marginTop: 16 },
  sectionTitle: {
    color: BRAND_COLORS.navyPrimary,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  label: {
    color: BRAND_COLORS.navyPrimary,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  input: {
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: BRAND_COLORS.lightBlue,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 46,
    marginBottom: 12,
    color: BRAND_COLORS.navyPrimary,
  },
  multiline: { minHeight: 72, textAlignVertical: 'top' },
  primaryBtn: {
    backgroundColor: BRAND_COLORS.electricBlue,
    borderRadius: 12,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  darkBtn: {
    backgroundColor: BRAND_COLORS.navyPrimary,
    borderRadius: 12,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { color: '#FFF', fontWeight: '700' },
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
  logoutBtn: { marginTop: 14, alignItems: 'center', paddingVertical: 10 },
  logoutText: { color: BRAND_COLORS.danger, fontWeight: '700' },
});
