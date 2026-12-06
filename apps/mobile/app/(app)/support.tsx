import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type SupportCategory,
} from '@universal-ai-learning/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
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

const CATEGORIES: Array<{ value: SupportCategory; label: string }> = [
  { value: 'TECHNICAL', label: 'Technical' },
  { value: 'LOGIN', label: 'Login' },
  { value: 'INCORRECT_QUESTION', label: 'Question Error' },
  { value: 'AI_TUTOR', label: 'AI Tutor' },
  { value: 'UPLOAD_FAILURE', label: 'Upload Failure' },
  { value: 'FEATURE_REQUEST', label: 'Feature Request' },
];

export default function MobileSupportScreen() {
  const router = useRouter();
  const [category, setCategory] = useState<SupportCategory>('TECHNICAL');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit() {
    if (subject.trim().length < 4 || description.trim().length < 10) {
      setError('Enter a subject (min 4 chars) and detailed description (min 10 chars).');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await mobileEngagementApi.createSupportTicket({
        category,
        subject: subject.trim(),
        description: description.trim(),
      });
      setSubject('');
      setDescription('');
      router.push('/(app)/support-tickets' as never);
    } catch (err) {
      setError(
        err instanceof MobileApiError ? err.message : 'Unable to submit ticket.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#FFF" />
        </Pressable>
        <View style={styles.flex}>
          <Text style={styles.title}>Support Centre</Text>
        </View>
        <Pressable
          onPress={() => router.push('/(app)/support-tickets' as never)}
          style={styles.historyBtn}
        >
          <Text style={styles.historyText}>My Tickets</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {error ? <Text style={styles.errorBox}>{error}</Text> : null}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Category</Text>
          <View style={styles.chipsWrap}>
            {CATEGORIES.map((c) => (
              <Pressable
                key={c.value}
                onPress={() => setCategory(c.value)}
                style={[styles.chip, category === c.value && styles.chipActive]}
              >
                <Text style={styles.chipText}>{c.label}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.sectionTitle}>Subject</Text>
          <TextInput
            value={subject}
            onChangeText={setSubject}
            placeholder="Short issue summary"
            placeholderTextColor="#94A3B8"
            style={styles.input}
          />

          <Text style={styles.sectionTitle}>Description</Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Describe what happened..."
            placeholderTextColor="#94A3B8"
            multiline
            style={[styles.input, styles.multiline]}
          />

          <Pressable
            onPress={() => void handleSubmit()}
            disabled={submitting}
            style={styles.primaryBtn}
          >
            <Text style={styles.btnText}>
              {submitting ? 'Submitting...' : 'Submit Support Ticket'}
            </Text>
          </Pressable>
        </View>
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
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(197, 215, 255, 0.16)',
  },
  backBtn: { padding: 6 },
  title: { color: '#FFF', fontSize: 18, fontWeight: '700' },
  historyBtn: {
    backgroundColor: BRAND_COLORS.navySecondary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  historyText: { color: BRAND_COLORS.electricBlue, fontSize: 12, fontWeight: '700' },
  scroll: { padding: 16 },
  card: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.2)',
    gap: 10,
  },
  sectionTitle: { color: '#FFF', fontSize: 14, fontWeight: '700' },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: BRAND_COLORS.navyPrimary,
  },
  chipActive: { backgroundColor: BRAND_COLORS.electricBlue },
  chipText: { color: '#FFF', fontSize: 12, fontWeight: '600' },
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
  multiline: { minHeight: 110, textAlignVertical: 'top' },
  primaryBtn: {
    backgroundColor: BRAND_COLORS.electricBlue,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  btnText: { color: '#FFF', fontSize: 14, fontWeight: '700' },
  errorBox: {
    backgroundColor: '#7F1D1D',
    color: '#FEE2E2',
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
});
