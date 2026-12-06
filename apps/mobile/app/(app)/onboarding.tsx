import { BRAND_COLORS, LearnerCategory } from '@universal-ai-learning/shared';
import { useRouter } from 'expo-router';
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
import { BrandHeader } from '../../src/components/BrandHeader';
import { useMobileAuth } from '../../src/context/AuthContext';
import { MobileApiError } from '../../src/lib/apiClient';

const CATEGORIES = [
  LearnerCategory.SCHOOL,
  LearnerCategory.COLLEGE,
  LearnerCategory.COMPETITIVE,
  LearnerCategory.PROFESSIONAL,
];

const SUGGESTED_INTERESTS = [
  'Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'AI / ML',
  'Programming',
  'Cloud & DevOps',
  'General Studies',
];

const LANGUAGES = ['English', 'Hindi', 'Tamil', 'Telugu', 'Bengali', 'Marathi'];

export default function MobileOnboardingScreen() {
  const { profile, updateProfile } = useMobileAuth();
  const router = useRouter();

  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [category, setCategory] = useState<LearnerCategory>(
    profile?.learnerCategory ?? LearnerCategory.COMPETITIVE,
  );
  const [educationLevel, setEducationLevel] = useState(
    profile?.educationLevel ?? '',
  );
  const [institution, setInstitution] = useState(profile?.institution ?? '');
  const [selectedInterests, setSelectedInterests] = useState<string[]>(
    profile?.learningInterests ?? [],
  );
  const [customInterest, setCustomInterest] = useState('');
  const [targetExamName, setTargetExamName] = useState(
    profile?.targetExamName ?? '',
  );
  const [preferredLanguage, setPreferredLanguage] = useState(
    profile?.preferredLanguage ?? 'English',
  );
  const [dailyMinutes, setDailyMinutes] = useState(
    String(profile?.dailyStudyMinutes ?? 90),
  );
  const [targetCompletionDate, setTargetCompletionDate] = useState(
    profile?.learningPreferences.targetCompletionDate ?? '',
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleInterest(tag: string) {
    setSelectedInterests((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag],
    );
  }

  async function submitOnboarding(skipOptional: boolean) {
    setError(null);
    setSaving(true);
    try {
      const mergedInterests = [...selectedInterests];
      if (customInterest.trim() && !mergedInterests.includes(customInterest.trim())) {
        mergedInterests.push(customInterest.trim());
      }

      await updateProfile({
        ...(fullName.trim().length >= 2 ? { fullName: fullName.trim() } : {}),
        learnerCategory: category,
        preferredLanguage,
        dailyStudyMinutes: Math.max(15, Number(dailyMinutes) || 90),
        ...(skipOptional
          ? {}
          : {
              educationLevel: educationLevel.trim() || null,
              institution: institution.trim() || null,
              learningInterests: mergedInterests,
              targetExamName: targetExamName.trim() || null,
              learningPreferences: {
                targetCompletionDate: targetCompletionDate.trim() || null,
              },
            }),
        onboardingCompleted: true,
      });

      router.replace('/(app)/(tabs)/home');
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Unable to save setup');
    } finally {
      setSaving(false);
    }
  }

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
          <BrandHeader
            title="Personalise Your Track"
            subtitle="Tailor study plans, target exams, and daily goals"
          />

          <View style={styles.card}>
            {error ? <Text style={styles.errorBox}>{error}</Text> : null}

            <Text style={styles.label}>Full Name</Text>
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              placeholder="Your name"
              style={styles.input}
            />

            <Text style={styles.label}>Education Category</Text>
            <View style={styles.chipGrid}>
              {CATEGORIES.map((item) => {
                const active = category === item;
                return (
                  <Pressable
                    key={item}
                    onPress={() => setCategory(item)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {item}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>Class / Degree / Professional Level (Optional)</Text>
            <TextInput
              value={educationLevel}
              onChangeText={setEducationLevel}
              placeholder="e.g., Class 12, B.Tech Semester 4, Senior Engineer"
              style={styles.input}
            />

            <Text style={styles.label}>Institution / Organization (Optional)</Text>
            <TextInput
              value={institution}
              onChangeText={setInstitution}
              placeholder="School, College, or Company"
              style={styles.input}
            />

            <Text style={styles.label}>Learning Interests (Optional)</Text>
            <View style={styles.chipGrid}>
              {SUGGESTED_INTERESTS.map((interest) => {
                const active = selectedInterests.includes(interest);
                return (
                  <Pressable
                    key={interest}
                    onPress={() => toggleInterest(interest)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {interest}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <TextInput
              value={customInterest}
              onChangeText={setCustomInterest}
              placeholder="Add custom interest (optional)"
              style={styles.input}
            />

            <Text style={styles.label}>Target Examination or Career Goal (Optional)</Text>
            <TextInput
              value={targetExamName}
              onChangeText={setTargetExamName}
              placeholder="e.g., NEET UG, JEE Main, UPSC CSE, Cloud Architect"
              style={styles.input}
            />

            <Text style={styles.label}>Preferred Language</Text>
            <View style={styles.chipGrid}>
              {LANGUAGES.map((lang) => {
                const active = preferredLanguage === lang;
                return (
                  <Pressable
                    key={lang}
                    onPress={() => setPreferredLanguage(lang)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {lang}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>Daily Available Study Time (Minutes)</Text>
            <TextInput
              value={dailyMinutes}
              onChangeText={setDailyMinutes}
              keyboardType="number-pad"
              style={styles.input}
            />

            <Text style={styles.label}>Target Completion Date (YYYY-MM-DD, Optional)</Text>
            <TextInput
              value={targetCompletionDate}
              onChangeText={setTargetCompletionDate}
              placeholder="2027-05-15"
              style={styles.input}
            />

            <Pressable
              onPress={() => void submitOnboarding(false)}
              disabled={saving}
              style={styles.primaryBtn}
            >
              {saving ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.btnText}>Save &amp; Continue to Dashboard</Text>
              )}
            </Pressable>

            <Pressable
              onPress={() => void submitOnboarding(true)}
              disabled={saving}
              style={styles.skipBtn}
            >
              <Text style={styles.skipText}>
                Skip optional questions &amp; complete later
              </Text>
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
  scroll: { padding: 20, paddingBottom: 40 },
  card: { backgroundColor: '#F4F8FF', borderRadius: 20, padding: 20 },
  label: {
    color: BRAND_COLORS.navyPrimary,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  chip: {
    borderWidth: 1,
    borderColor: BRAND_COLORS.lightBlue,
    backgroundColor: '#FFF',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipActive: {
    backgroundColor: BRAND_COLORS.electricBlue,
    borderColor: BRAND_COLORS.electricBlue,
  },
  chipText: { color: BRAND_COLORS.navyPrimary, fontSize: 12, fontWeight: '600' },
  chipTextActive: { color: '#FFF' },
  input: {
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: BRAND_COLORS.lightBlue,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 46,
    marginBottom: 14,
    color: BRAND_COLORS.navyPrimary,
  },
  primaryBtn: {
    backgroundColor: BRAND_COLORS.electricBlue,
    borderRadius: 12,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  btnText: { color: '#FFF', fontWeight: '700', fontSize: 15 },
  skipBtn: {
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  skipText: {
    color: BRAND_COLORS.navySecondary,
    fontWeight: '600',
    fontSize: 13,
    textDecorationLine: 'underline',
  },
  errorBox: {
    backgroundColor: '#FEE2E2',
    color: '#991B1B',
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
});
