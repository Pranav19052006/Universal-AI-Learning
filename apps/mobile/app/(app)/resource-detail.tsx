import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type ExtractedPageContentDTO,
  type LearningResourceDTO,
} from '@universal-ai-learning/shared';
import * as DocumentPicker from 'expo-document-picker';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  MobileApiError,
  mobileApiRequest,
  uploadMobileResourceWithProgress,
} from '../../src/lib/apiClient';

export default function MobileResourceDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = params.id;

  const [resource, setResource] = useState<LearningResourceDTO | null>(null);
  const [pages, setPages] = useState<ExtractedPageContentDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [transcriptInput, setTranscriptInput] = useState('');
  const [uploadingSupplement, setUploadingSupplement] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [resData, contentData] = await Promise.all([
        mobileApiRequest<LearningResourceDTO>(`/resources/${id}`, {
          method: 'GET',
        }),
        mobileApiRequest<ExtractedPageContentDTO[]>(`/resources/${id}/content`, {
          method: 'GET',
        }),
      ]);
      setResource(resData);
      setPages(contentData);
    } catch (err) {
      setError(
        err instanceof MobileApiError ? err.message : 'Unable to load resource',
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  async function handleRetry() {
    if (!id) return;
    await mobileApiRequest(`/resources/${id}/retry`, { method: 'POST' });
    setTimeout(() => void loadDetail(), 1000);
  }

  async function handleDelete() {
    if (!id) return;
    await mobileApiRequest(`/resources/${id}`, { method: 'DELETE' });
    router.replace('/(app)/resources');
  }

  async function handleSaveTranscript() {
    if (!id || !transcriptInput.trim()) return;
    setUploadingSupplement(true);
    setError(null);
    try {
      await mobileApiRequest(`/resources/${id}/transcript`, {
        method: 'POST',
        body: JSON.stringify({ transcriptText: transcriptInput.trim() }),
      });
      setTranscriptInput('');
      await loadDetail();
    } catch (err) {
      setError(
        err instanceof MobileApiError ? err.message : 'Unable to save transcript.',
      );
    } finally {
      setUploadingSupplement(false);
    }
  }

  async function handleUploadPdfOrVtt() {
    if (!id) return;
    const picked = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'text/plain', 'text/vtt', '*/*'],
      copyToCacheDirectory: true,
    });
    if (picked.canceled || !picked.assets?.[0]) return;
    const asset = picked.assets[0];
    setUploadingSupplement(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', {
        uri: asset.uri,
        name: asset.name,
        type: asset.mimeType ?? 'application/pdf',
      } as unknown as Blob);
      await uploadMobileResourceWithProgress<LearningResourceDTO>(
        `/resources/${id}/transcript`,
        fd,
        () => {},
      );
      await loadDetail();
    } catch (err) {
      setError(
        err instanceof MobileApiError ? err.message : 'Supplement upload failed.',
      );
    } finally {
      setUploadingSupplement(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#FFF" />
        </Pressable>
        <Text style={styles.title} numberOfLines={1}>
          {resource?.title ?? 'Resource Detail'}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {loading ? (
          <ActivityIndicator color={BRAND_COLORS.electricBlue} />
        ) : error || !resource ? (
          <View style={styles.card}>
            <Text style={styles.body}>{error ?? 'Resource not found.'}</Text>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.badge}>
                {resource.sourcePlatform
                  ? `${resource.sourcePlatform} • ${resource.resourceType}`
                  : resource.resourceType}{' '}
                • {resource.processingStatus}
              </Text>
              <Text style={styles.heading}>{resource.title}</Text>
              {resource.source ? (
                <Text style={styles.body}>
                  {resource.source.platformName} ({resource.source.lectureType}) • Access:{' '}
                  {resource.source.accessState}
                  {resource.transcript
                    ? ` • Transcript: ${resource.transcript.availabilityStatus}`
                    : ''}
                </Text>
              ) : null}
              {resource.description ? (
                <Text style={styles.body}>{resource.description}</Text>
              ) : null}
              {resource.latestJob?.errorMessage ? (
                <Text style={styles.warn}>{resource.latestJob.errorMessage}</Text>
              ) : null}

              <View style={styles.actionsRow}>
                {resource.externalUrl ? (
                  <Pressable
                    onPress={() => void Linking.openURL(resource.externalUrl!)}
                    style={styles.primaryBtn}
                  >
                    <Text style={styles.btnText}>Open External Link</Text>
                  </Pressable>
                ) : null}
                {(resource.file || resource.externalUrl) ? (
                  <Pressable
                    onPress={() => void handleRetry()}
                    style={styles.secondaryBtn}
                  >
                    <Text style={styles.btnText}>Reprocess</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={() => void handleDelete()}
                  style={styles.deleteBtn}
                >
                  <Text style={styles.deleteText}>Delete</Text>
                </Pressable>
              </View>

              {pages.length > 0 ? (
                <View style={styles.actionsRow}>
                  <Link
                    href={{
                      pathname: '/(app)/ai-notes',
                      params: { resourceId: resource.id, format: 'VERY_SHORT' },
                    }}
                    asChild
                  >
                    <Pressable style={styles.primaryBtn}>
                      <Text style={styles.btnText}>Short Notes</Text>
                    </Pressable>
                  </Link>
                  <Link
                    href={{
                      pathname: '/(app)/ai-quiz',
                      params: { resourceId: resource.id, qType: 'ASSERTION_REASON' },
                    }}
                    asChild
                  >
                    <Pressable style={styles.secondaryBtn}>
                      <Text style={styles.btnText}>Assertion-Reason Quiz</Text>
                    </Pressable>
                  </Link>
                  <Link
                    href={{
                      pathname: '/(app)/ai-tutor',
                      params: { resourceId: resource.id },
                    }}
                    asChild
                  >
                    <Pressable style={styles.secondaryBtn}>
                      <Text style={styles.btnText}>Ask AI Doubt</Text>
                    </Pressable>
                  </Link>
                </View>
              ) : null}
            </View>

            {resource.externalUrl ? (
              <View style={styles.card}>
                <Text style={styles.badge}>TRANSCRIPT / ACCESSIBLE PDF FALLBACK</Text>
                <TextInput
                  value={transcriptInput}
                  onChangeText={setTranscriptInput}
                  multiline
                  placeholder="[00:15] Paste lecture transcript or notes..."
                  placeholderTextColor="#94A3B8"
                  style={styles.transcriptInput}
                />
                <View style={styles.actionsRow}>
                  <Pressable
                    onPress={() => void handleSaveTranscript()}
                    disabled={uploadingSupplement}
                    style={styles.primaryBtn}
                  >
                    <Text style={styles.btnText}>
                      {uploadingSupplement ? 'Saving...' : 'Save Transcript'}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => void handleUploadPdfOrVtt()}
                    disabled={uploadingSupplement}
                    style={styles.secondaryBtn}
                  >
                    <Text style={styles.btnText}>Upload PDF / VTT</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}

            <Text style={styles.sectionHeading}>
              Extracted Content ({pages.length} block(s))
            </Text>

            {pages.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.body}>
                  {typeof resource.metadata?.transcriptMessage === 'string'
                    ? resource.metadata.transcriptMessage
                    : 'No extracted text available for this resource yet.'}
                </Text>
              </View>
            ) : (
              pages.map((p) => (
                <View key={p.id} style={styles.card}>
                  <Text style={styles.badge}>
                    Page / Slide {p.pageNumber} • {p.sourceMethod} • {p.wordCount} words
                  </Text>
                  <Text style={styles.contentText}>{p.contentText}</Text>
                </View>
              ))
            )}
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
  title: { color: '#FFF', fontSize: 17, fontWeight: '700', flex: 1 },
  scroll: { padding: 16, paddingBottom: 40 },
  card: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.2)',
    marginBottom: 14,
  },
  badge: { color: BRAND_COLORS.electricBlue, fontSize: 11, fontWeight: '700' },
  heading: { color: '#FFF', fontSize: 18, fontWeight: '800', marginTop: 6 },
  body: { color: BRAND_COLORS.lightBlue, fontSize: 13, marginTop: 6, lineHeight: 19 },
  warn: { color: '#FDE68A', fontSize: 12, marginTop: 8 },
  actionsRow: { flexDirection: 'row', gap: 8, marginTop: 14, flexWrap: 'wrap' },
  primaryBtn: {
    backgroundColor: BRAND_COLORS.electricBlue,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  secondaryBtn: {
    backgroundColor: BRAND_COLORS.navyPrimary,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.3)',
  },
  deleteBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.18)',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  btnText: { color: '#FFF', fontSize: 12, fontWeight: '700' },
  deleteText: { color: '#FCA5A5', fontSize: 12, fontWeight: '700' },
  sectionHeading: { color: '#FFF', fontSize: 15, fontWeight: '700', marginBottom: 10 },
  contentText: { color: '#FFF', fontSize: 13, lineHeight: 20, marginTop: 8 },
  transcriptInput: {
    backgroundColor: BRAND_COLORS.navyPrimary,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.28)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#FFF',
    fontSize: 12,
    minHeight: 74,
    textAlignVertical: 'top',
    marginTop: 8,
  },
});
