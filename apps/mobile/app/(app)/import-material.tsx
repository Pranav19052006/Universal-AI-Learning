import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type LectureImportMode,
  type LectureStudyPackOutputKey,
  type LectureStudyPackResponseDTO,
  type LearningResourceDTO,
  type PlatformDetectionResultDTO,
  type ResourceFolderDTO,
  type ResourceTaxonomyOptions,
  type SpeechLanguageHint,
  type SttProviderAvailabilityDTO,
  type SttProviderId,
} from '@universal-ai-learning/shared';
import * as DocumentPicker from 'expo-document-picker';
import { Link, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  PermissionsAndroid,
  Platform,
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
import {
  hasAccessibleMobileTranscript,
  mobileLectureNotesApi,
} from '../../src/lib/lectureNotesApi';
import { mobileStudyTrackerApi } from '../../src/lib/studyTrackerApi';

const ALL_PACK_OUTPUTS: LectureStudyPackOutputKey[] = [
  'DETAILED_NOTES',
  'SHORT_NOTES',
  'REVISION_NOTES',
  'FORMULA_SHEET',
  'DEFINITIONS',
  'MIND_MAP',
  'FLASHCARDS',
  'NEET_MCQS',
];

export default function MobileImportMaterialScreen() {
  const router = useRouter();
  const urlInputRef = useRef<TextInput>(null);

  const [importMode, setImportMode] = useState<LectureImportMode>('YOUTUBE_LECTURE');
  const [url, setUrl] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [examId, setExamId] = useState('');
  const [folderId, setFolderId] = useState('');

  const [taxonomy, setTaxonomy] = useState<ResourceTaxonomyOptions>({
    exams: [],
    subjects: [],
    chapters: [],
    topics: [],
  });
  const [folders, setFolders] = useState<ResourceFolderDTO[]>([]);
  const [history, setHistory] = useState<LearningResourceDTO[]>([]);

  const [detecting, setDetecting] = useState(false);
  const [detection, setDetection] = useState<PlatformDetectionResultDTO | null>(null);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [processingStage, setProcessingStage] = useState<string | null>(null);
  const [importedResource, setImportedResource] = useState<LearningResourceDTO | null>(null);

  const [transcriptText, setTranscriptText] = useState('');
  const [uploadingSupplement, setUploadingSupplement] = useState(false);
  const [languageHint, setLanguageHint] = useState<SpeechLanguageHint>('auto');
  const [sttProvider, setSttProvider] = useState<SttProviderId>('auto');
  const [sttConfig, setSttConfig] = useState<SttProviderAvailabilityDTO | null>(null);
  const [standaloneFallbackOpen, setStandaloneFallbackOpen] = useState(false);

  // Study Pack builder
  const [packLanguage, setPackLanguage] = useState<'English' | 'Hindi'>('English');
  const [generatingPack, setGeneratingPack] = useState(false);
  const [studyPack, setStudyPack] = useState<LectureStudyPackResponseDTO | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [resList, taxData, folderList, stt] = await Promise.all([
        mobileApiRequest<LearningResourceDTO[]>('/resources?limit=30', { method: 'GET' }),
        mobileApiRequest<ResourceTaxonomyOptions>('/resources/taxonomy', { method: 'GET' }),
        mobileApiRequest<ResourceFolderDTO[]>('/folders', { method: 'GET' }),
        mobileLectureNotesApi.getSttConfig().catch(() => null),
      ]);
      setHistory(
        resList.filter(
          (r) =>
            r.resourceType === 'YOUTUBE_LINK' ||
            r.resourceType === 'WEBSITE_LINK' ||
            r.resourceType === 'AUDIO' ||
            r.resourceType === 'VIDEO' ||
            r.sourcePlatform !== null,
        ),
      );
      setTaxonomy(taxData);
      setFolders(folderList);
      if (stt) setSttConfig(stt);
    } catch {
      // ignore offline load
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handlePasteHelper() {
    setError(null);
    const clip = (globalThis as { navigator?: { clipboard?: { readText?: () => Promise<string> } } })
      .navigator?.clipboard;
    if (clip?.readText) {
      try {
        const text = (await clip.readText()).trim();
        if (text) {
          setUrl(text);
          setMessage('URL pasted from clipboard.');
          return;
        }
      } catch {
        // fall through to focus helper
      }
    }
    urlInputRef.current?.focus();
    setMessage('Long-press in the URL field below and tap Paste.');
  }

  async function handleDetectPlatform() {
    if (!url.trim()) {
      setError('Enter a YouTube or coaching lecture URL first.');
      return;
    }
    setDetecting(true);
    setError(null);
    setMessage(null);
    try {
      const result = await mobileApiRequest<PlatformDetectionResultDTO>(
        '/resources/detect-platform',
        {
          method: 'POST',
          body: JSON.stringify({ url: url.trim() }),
        },
      );
      setDetection(result);
      if (result.platformCode === 'YOUTUBE') setImportMode('YOUTUBE_LECTURE');
      else if (result.platformCode === 'COACHING_BATCH') setImportMode('COACHING_BATCH');
      if (!customTitle && result.suggestedTitle) setCustomTitle(result.suggestedTitle);
    } catch (err) {
      setDetection(null);
      setError(err instanceof MobileApiError ? err.message : 'Unable to detect platform.');
    } finally {
      setDetecting(false);
    }
  }

  async function handleImport() {
    if (!url.trim()) {
      setError('Enter a valid URL before importing.');
      return;
    }
    setImporting(true);
    setError(null);
    setMessage(null);
    setStudyPack(null);
    setProgress(40);
    setProcessingStage('Checking accessible captions & subtitles...');
    try {
      const created = await mobileApiRequest<LearningResourceDTO>(
        '/resources/import-url',
        {
          method: 'POST',
          body: JSON.stringify({
            url: url.trim(),
            importMode,
            title: customTitle.trim() || undefined,
            subjectId: subjectId || null,
            examId: examId || null,
            folderId: folderId || null,
          }),
        },
      );
      setProgress(100);
      setImportedResource(created);
      if (hasAccessibleMobileTranscript(created)) {
        setProcessingStage(
          `Transcript retrieved (${created.transcript?.segments.length ?? 0} segments)`,
        );
        setMessage(`Imported "${created.title}" with subtitles ready.`);
      } else {
        setProcessingStage('Subtitles unavailable — use Audio/Video/Record/Paste fallback');
        setMessage(
          `Imported "${created.title}". No subtitles found; upload audio/video, record audio, or paste transcript below.`,
        );
      }
      await loadData();
    } catch (err) {
      setProgress(null);
      setProcessingStage(null);
      setError(err instanceof MobileApiError ? err.message : 'Import failed.');
    } finally {
      setImporting(false);
    }
  }

  function handleClear() {
    setUrl('');
    setCustomTitle('');
    setDetection(null);
    setImportedResource(null);
    setTranscriptText('');
    setStudyPack(null);
    setStandaloneFallbackOpen(false);
    setProgress(null);
    setProcessingStage(null);
    setError(null);
    setMessage(null);
  }

  async function handleSaveTranscriptText(targetId: string) {
    if (!transcriptText.trim()) return;
    setUploadingSupplement(true);
    setError(null);
    setProcessingStage('Chunking & saving transcript...');
    try {
      const updated = await mobileApiRequest<LearningResourceDTO>(
        `/resources/${targetId}/transcript`,
        {
          method: 'POST',
          body: JSON.stringify({
            transcriptText: transcriptText.trim(),
            language: languageHint === 'hi' ? 'hi' : 'en',
          }),
        },
      );
      setImportedResource(updated);
      setTranscriptText('');
      setProcessingStage('Transcript indexed');
      setMessage('Transcript indexed for AI Notes, Mind Maps, Flashcards & MCQs.');
      await loadData();
    } catch (err) {
      setProcessingStage(null);
      setError(err instanceof MobileApiError ? err.message : 'Transcript upload failed.');
    } finally {
      setUploadingSupplement(false);
    }
  }

  async function handlePickAndTranscribeMedia(
    kind: 'AUDIO' | 'VIDEO',
    targetId?: string | null,
  ) {
    const pickerTypes =
      kind === 'AUDIO'
        ? ['audio/mpeg', 'audio/wav', 'audio/mp4', 'audio/x-m4a', 'audio/webm', 'audio/*']
        : ['video/mp4', 'video/webm', 'video/*'];
    const result = await DocumentPicker.getDocumentAsync({
      type: pickerTypes,
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    setUploadingSupplement(true);
    setProgress(10);
    setError(null);
    setProcessingStage(`Uploading ${asset.name} & running ${sttProvider} STT...`);
    try {
      const updated = await mobileLectureNotesApi.transcribeMediaForResource({
        resourceId: targetId,
        file: {
          uri: asset.uri,
          name: asset.name,
          mimeType:
            asset.mimeType ??
            (kind === 'AUDIO' ? 'audio/mpeg' : 'video/mp4'),
        },
        title: customTitle.trim() || undefined,
        subjectId: subjectId || null,
        examId: examId || null,
        folderId: folderId || null,
        languageHint,
        sttProvider,
        onProgress: (pct) => {
          setProgress(pct);
          if (pct >= 100) {
            setProcessingStage('Transcribing speech & indexing timestamps...');
          }
        },
      });
      setImportedResource(updated);
      setStandaloneFallbackOpen(false);
      setProcessingStage('Transcribed & indexed');
      setMessage(
        `Transcribed "${asset.name}" (${updated.transcript?.segments.length ?? 0} timestamped segments).`,
      );
      await loadData();
    } catch (err) {
      setProgress(null);
      setProcessingStage(null);
      setError(
        err instanceof MobileApiError
          ? err.message
          : 'Media transcription failed. Check STT configuration or paste transcript.',
      );
    } finally {
      setUploadingSupplement(false);
    }
  }

  async function handleAndroidRecordPermissionAndPick(targetId?: string | null) {
    setError(null);
    if (Platform.OS === 'android') {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        {
          title: 'Microphone Permission for Lecture Recording',
          message:
            'UNIVERSAL AI LEARNING needs microphone access to record or attach lecture audio when subtitles are unavailable.',
          buttonPositive: 'Allow',
          buttonNegative: 'Cancel',
        },
      );
      if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
        setError(
          'Microphone permission was denied on Android. Allow Mic permission in Settings or upload an audio file.',
        );
        return;
      }
    }

    Alert.alert(
      'Record Lecture Audio',
      'Microphone permission verified. Pick your recorded lecture audio (.m4a, .mp3, .wav) from your Android Voice Recorder / Downloads to transcribe cleanly.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Select Recording',
          onPress: () => void handlePickAndTranscribeMedia('AUDIO', targetId),
        },
      ],
    );
  }

  async function handleUploadPdfOrTranscriptFile(targetId: string) {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'text/plain', 'text/vtt', '*/*'],
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    setUploadingSupplement(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', {
        uri: asset.uri,
        name: asset.name,
        type: asset.mimeType ?? 'application/pdf',
      } as unknown as Blob);
      const updated = await uploadMobileResourceWithProgress<LearningResourceDTO>(
        `/resources/${targetId}/transcript`,
        fd,
        (pct) => setProgress(pct),
      );
      setImportedResource(updated);
      setMessage(`Processed "${asset.name}" for AI study tools.`);
      await loadData();
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'File supplement failed.');
    } finally {
      setUploadingSupplement(false);
    }
  }

  async function handleDirectPermittedFileUpload() {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'text/plain', 'text/vtt', '*/*'],
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    setImporting(true);
    setProgress(20);
    setError(null);
    setMessage(null);
    try {
      const fd = new FormData();
      fd.append('file', {
        uri: asset.uri,
        name: asset.name,
        type: asset.mimeType ?? 'application/pdf',
      } as unknown as Blob);
      if (customTitle.trim()) fd.append('title', customTitle.trim());
      if (folderId) fd.append('folderId', folderId);
      if (subjectId) fd.append('subjectId', subjectId);
      if (examId) fd.append('examId', examId);

      const uploaded = await uploadMobileResourceWithProgress<LearningResourceDTO>(
        '/resources/upload',
        fd,
        (pct) => setProgress(pct),
      );
      setProgress(100);
      setImportedResource(uploaded);
      setMessage(
        `Uploaded permitted study file "${uploaded.title}". Generate your Lecture Study Pack below.`,
      );
      await loadData();
    } catch (err) {
      setProgress(null);
      setError(
        err instanceof MobileApiError ? err.message : 'Permitted file upload failed.',
      );
    } finally {
      setImporting(false);
    }
  }

  async function handleGenerateCompleteStudyPack(
    outputsOverride?: LectureStudyPackOutputKey[],
  ) {
    if (!importedResource) return;
    setGeneratingPack(true);
    setError(null);
    try {
      const res = await mobileLectureNotesApi.generateStudyPack({
        resourceId: importedResource.id,
        outputs: outputsOverride ?? ALL_PACK_OUTPUTS,
        preferredLanguage: packLanguage,
        forceRegenerate: Boolean(outputsOverride),
      });
      setStudyPack((prev) => {
        if (!outputsOverride || !prev || prev.resourceId !== res.resourceId) {
          return res;
        }
        const merged = [...prev.items];
        for (const item of res.items) {
          const idx = merged.findIndex((m) => m.key === item.key);
          if (idx >= 0) merged[idx] = item;
          else merged.push(item);
        }
        return { ...res, items: merged };
      });
    } catch (err) {
      setError(
        err instanceof MobileApiError
          ? err.message
          : 'Failed to generate Lecture Study Pack.',
      );
    } finally {
      setGeneratingPack(false);
    }
  }

  async function handleMarkDone(item: LearningResourceDTO) {
    setError(null);
    try {
      await mobileStudyTrackerApi.recordLectureCompleted({
        resourceId: item.id,
        title: item.title,
        topic: item.title,
        subject: item.subjectName ?? 'General',
        sourceUrl: item.externalUrl ?? null,
        minutes: 45,
      });
      setMessage(`Saved "${item.title}" completion (+45m) to Study Tracker.`);
    } catch (err) {
      setError(
        err instanceof MobileApiError
          ? err.message
          : 'Failed to save lecture completion to backend.',
      );
    }
  }

  async function handleRetry(id: string) {
    try {
      await mobileApiRequest(`/resources/${id}/retry`, { method: 'POST' });
      setMessage('Reprocessing queued.');
      await loadData();
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Retry failed.');
    }
  }

  async function handleDelete(id: string) {
    Alert.alert('Delete Imported Resource', 'Remove this resource from your library?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void mobileApiRequest(`/resources/${id}`, { method: 'DELETE' }).then(() =>
            loadData(),
          );
        },
      },
    ]);
  }

  const showFallbackCard =
    standaloneFallbackOpen ||
    (importedResource !== null &&
      (!hasAccessibleMobileTranscript(importedResource) ||
        importedResource.source?.accessState === 'REQUIRES_AUTH' ||
        importedResource.source?.accessState === 'RESTRICTED'));

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#FFF" />
        </Pressable>
        <View style={styles.flex}>
          <Text style={styles.title}>Lecture-to-Notes Studio</Text>
          <Text style={styles.subtitle}>
            Subtitles, Audio/Video Whisper Fallback &amp; Study Pack
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Mode Switcher */}
        <View style={styles.tabRow}>
          <Pressable
            onPress={() => setImportMode('YOUTUBE_LECTURE')}
            style={[styles.tabBtn, importMode === 'YOUTUBE_LECTURE' && styles.tabBtnActive]}
          >
            <Ionicons name="logo-youtube" size={16} color="#FFF" />
            <Text style={styles.tabText}>YouTube Lecture</Text>
          </Pressable>
          <Pressable
            onPress={() => setImportMode('COACHING_BATCH')}
            style={[styles.tabBtn, importMode === 'COACHING_BATCH' && styles.tabBtnActive]}
          >
            <Ionicons name="globe-outline" size={16} color="#FFF" />
            <Text style={styles.tabText}>Coaching / Batch</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>
            {importMode === 'YOUTUBE_LECTURE'
              ? 'YouTube Video, Shorts, or Playlist URL'
              : 'Coaching Batch / Educational Portal URL'}
          </Text>
          <TextInput
            ref={urlInputRef}
            value={url}
            onChangeText={setUrl}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="https://..."
            placeholderTextColor="#94A3B8"
            style={styles.input}
          />
          <TextInput
            value={customTitle}
            onChangeText={setCustomTitle}
            placeholder="Custom title (optional)"
            placeholderTextColor="#94A3B8"
            style={styles.input}
          />

          <View style={styles.btnGrid}>
            <Pressable onPress={() => void handlePasteHelper()} style={styles.secondaryBtn}>
              <Text style={styles.btnText}>Paste URL</Text>
            </Pressable>
            <Pressable onPress={() => void handleDetectPlatform()} style={styles.secondaryBtn}>
              <Text style={styles.btnText}>
                {detecting ? 'Detecting...' : 'Detect Platform'}
              </Text>
            </Pressable>
            <Pressable onPress={() => void handleImport()} style={styles.primaryBtn}>
              <Text style={styles.btnText}>
                {importing ? 'Checking Subtitles...' : 'Import & Check'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setStandaloneFallbackOpen((v) => !v)}
              style={styles.secondaryBtn}
            >
              <Text style={styles.btnText}>Audio / Video / Mic</Text>
            </Pressable>
            <Pressable
              onPress={() => void handleDirectPermittedFileUpload()}
              disabled={importing}
              style={styles.secondaryBtn}
            >
              <Text style={styles.btnText}>Upload PDF</Text>
            </Pressable>
            <Pressable onPress={handleClear} style={styles.clearBtn}>
              <Text style={styles.clearText}>Clear</Text>
            </Pressable>
          </View>

          {(progress !== null || processingStage) ? (
            <View style={styles.progressBox}>
              <Text style={styles.progressLabel}>
                {processingStage ?? `Import Progress (${importedResource?.processingStatus ?? 'WORKING'})`}
                {progress !== null ? ` • ${progress}%` : ''}
              </Text>
              {progress !== null && (
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${progress}%` }]} />
                </View>
              )}
            </View>
          ) : null}
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {message ? (
          <View style={styles.successBox}>
            <Text style={styles.successText}>{message}</Text>
          </View>
        ) : null}

        {/* Subtitle-Unavailable Fallback (Audio, Video, Mic Permission, Paste) */}
        {showFallbackCard ? (
          <View style={styles.warnCard}>
            <Text style={styles.warnHeading}>
              Subtitle-Unavailable Fallback (Audio / Video / Record / Transcript)
            </Text>
            <Text style={styles.body}>
              Choose spoken lecture language and Speech-to-Text engine. Cloud STT providers enforce metered quota limits.
            </Text>

            <Text style={[styles.label, { marginTop: 8 }]}>Spoken Language</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {(
                [
                  { id: 'auto', label: 'Auto (HI/EN)' },
                  { id: 'hinglish', label: 'Hinglish' },
                  { id: 'en', label: 'English' },
                  { id: 'hi', label: 'Hindi' },
                ] as const
              ).map((l) => (
                <Pressable
                  key={l.id}
                  onPress={() => setLanguageHint(l.id)}
                  style={[styles.chip, languageHint === l.id && styles.chipActive]}
                >
                  <Text style={[styles.chipText, languageHint === l.id && styles.chipTextActive]}>
                    {l.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <Text style={styles.label}>Speech-to-Text Engine</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {(
                [
                  { id: 'auto', label: 'Auto' },
                  { id: 'groq_whisper', label: 'Groq Whisper' },
                  { id: 'gemini', label: 'Gemini Audio' },
                ] as const
              ).map((p) => (
                <Pressable
                  key={p.id}
                  onPress={() => setSttProvider(p.id)}
                  style={[styles.chip, sttProvider === p.id && styles.chipActive]}
                >
                  <Text style={[styles.chipText, sttProvider === p.id && styles.chipTextActive]}>
                    {p.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            {sttConfig ? (
              <Text style={styles.body}>
                Server ffmpeg: {sttConfig.ffmpegAvailable ? 'Ready' : 'Not installed (<=18 MB direct)'}
              </Text>
            ) : null}

            <View style={[styles.btnGrid, { marginTop: 10 }]}>
              <Pressable
                onPress={() => void handlePickAndTranscribeMedia('AUDIO', importedResource?.id)}
                disabled={uploadingSupplement}
                style={styles.primaryBtn}
              >
                <Text style={styles.btnText}>Upload Audio (MP3/WAV/M4A)</Text>
              </Pressable>
              <Pressable
                onPress={() => void handlePickAndTranscribeMedia('VIDEO', importedResource?.id)}
                disabled={uploadingSupplement}
                style={styles.primaryBtn}
              >
                <Text style={styles.btnText}>Upload Video (MP4/WebM)</Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  void handleAndroidRecordPermissionAndPick(importedResource?.id)
                }
                disabled={uploadingSupplement}
                style={styles.secondaryBtn}
              >
                <Text style={styles.btnText}>Record Audio (Mic)</Text>
              </Pressable>
            </View>

            {importedResource ? (
              <>
                <TextInput
                  value={transcriptText}
                  onChangeText={setTranscriptText}
                  multiline
                  placeholder="[00:15] Or paste lecture transcript here..."
                  placeholderTextColor="#94A3B8"
                  style={[styles.input, { minHeight: 75, textAlignVertical: 'top', marginTop: 10 }]}
                />
                <View style={styles.btnGrid}>
                  <Pressable
                    onPress={() => void handleSaveTranscriptText(importedResource.id)}
                    disabled={uploadingSupplement}
                    style={styles.primaryBtn}
                  >
                    <Text style={styles.btnText}>
                      {uploadingSupplement ? 'Saving...' : 'Save Transcript'}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => void handleUploadPdfOrTranscriptFile(importedResource.id)}
                    disabled={uploadingSupplement}
                    style={styles.secondaryBtn}
                  >
                    <Text style={styles.btnText}>Upload PDF / VTT</Text>
                  </Pressable>
                </View>
              </>
            ) : null}
          </View>
        ) : null}

        {/* Uncertain Terms & Transcription Warnings */}
        {importedResource?.transcript &&
        ((importedResource.transcript.uncertainTerms?.length ?? 0) > 0 ||
          (importedResource.transcript.transcriptionWarnings?.length ?? 0) > 0) ? (
          <View style={styles.warnCard}>
            <Text style={styles.warnHeading}>
              Transcription Cautions &amp; Uncertain Scientific Terms
            </Text>
            {importedResource.transcript.transcriptionWarnings?.map((w, idx) => (
              <Text key={`w-${idx}`} style={styles.body}>
                • {w.timestampLabel ? `[${w.timestampLabel}] ` : ''}({w.category}) {w.message}
              </Text>
            ))}
            {importedResource.transcript.uncertainTerms?.map((t, idx) => (
              <Text key={`t-${idx}`} style={styles.body}>
                • Verify &ldquo;{t.term}&rdquo;
                {t.timestampLabel ? ` @ ${t.timestampLabel}` : ''}: {t.suggestedCheck}
              </Text>
            ))}
          </View>
        ) : null}

        {/* Study Pack Builder */}
        {importedResource ? (
          <View style={styles.card}>
            <Text style={styles.badge}>
              LECTURE STUDY PACK • 8 OUTPUTS (CACHED)
            </Text>
            <Text style={styles.itemTitle}>{importedResource.title}</Text>
            {importedResource.transcript ? (
              <Text style={styles.body}>
                {importedResource.transcript.wordCount} words •{' '}
                {importedResource.transcript.segments.length} segments
                {importedResource.transcript.fromCache ? ' • Cached Transcript' : ''}
              </Text>
            ) : null}

            {hasAccessibleMobileTranscript(importedResource) ? (
              <View style={{ marginTop: 10, gap: 8 }}>
                <View style={styles.btnGrid}>
                  <Pressable
                    onPress={() => setPackLanguage('English')}
                    style={[styles.chip, packLanguage === 'English' && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, packLanguage === 'English' && styles.chipTextActive]}>
                      English Notes
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setPackLanguage('Hindi')}
                    style={[styles.chip, packLanguage === 'Hindi' && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, packLanguage === 'Hindi' && styles.chipTextActive]}>
                      Hindi Notes
                    </Text>
                  </Pressable>
                </View>

                <Pressable
                  onPress={() => void handleGenerateCompleteStudyPack()}
                  disabled={generatingPack}
                  style={styles.primaryBtn}
                >
                  {generatingPack ? (
                    <ActivityIndicator color="#FFF" size="small" />
                  ) : (
                    <Text style={[styles.btnText, { textAlign: 'center' }]}>
                      Generate Complete Lecture Study Pack
                    </Text>
                  )}
                </Pressable>

                {studyPack?.items.map((item) => (
                  <View
                    key={item.key}
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingVertical: 4,
                    }}
                  >
                    <Text style={styles.body}>
                      {item.key.replace(/_/g, ' ')}:{' '}
                      {item.status === 'SUCCESS'
                        ? item.fromCache
                          ? 'Cached'
                          : 'Generated'
                        : item.errorMessage ?? 'Failed'}
                    </Text>
                    {item.status === 'FAILED' ? (
                      <Pressable
                        onPress={() => void handleGenerateCompleteStudyPack([item.key])}
                        style={styles.secondaryBtn}
                      >
                        <Text style={styles.btnText}>Retry</Text>
                      </Pressable>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}

            <View style={styles.historyActions}>
              <Link
                href={{
                  pathname: '/(app)/ai-notes',
                  params: { resourceId: importedResource.id, format: 'DETAILED' },
                }}
                asChild
              >
                <Pressable style={styles.secondaryBtn}>
                  <Text style={styles.btnText}>Detailed Notes</Text>
                </Pressable>
              </Link>
              <Link
                href={{
                  pathname: '/(app)/ai-notes',
                  params: { resourceId: importedResource.id, format: 'VERY_SHORT' },
                }}
                asChild
              >
                <Pressable style={styles.secondaryBtn}>
                  <Text style={styles.btnText}>Short Notes</Text>
                </Pressable>
              </Link>
              <Link
                href={{
                  pathname: '/(app)/ai-notes',
                  params: {
                    resourceId: importedResource.id,
                    format: 'LAST_MINUTE_REVISION',
                  },
                }}
                asChild
              >
                <Pressable style={styles.secondaryBtn}>
                  <Text style={styles.btnText}>Revision</Text>
                </Pressable>
              </Link>
              <Link
                href={{
                  pathname: '/(app)/ai-notes',
                  params: { resourceId: importedResource.id, format: 'FORMULA_SHEET' },
                }}
                asChild
              >
                <Pressable style={styles.secondaryBtn}>
                  <Text style={styles.btnText}>Formulas</Text>
                </Pressable>
              </Link>
              <Link
                href={{
                  pathname: '/(app)/ai-notes',
                  params: {
                    resourceId: importedResource.id,
                    format: 'IMPORTANT_DEFINITIONS',
                  },
                }}
                asChild
              >
                <Pressable style={styles.secondaryBtn}>
                  <Text style={styles.btnText}>Definitions</Text>
                </Pressable>
              </Link>
              <Link
                href={{
                  pathname: '/(app)/ai-mindmaps',
                  params: { resourceId: importedResource.id },
                }}
                asChild
              >
                <Pressable style={styles.secondaryBtn}>
                  <Text style={styles.btnText}>Mind Maps</Text>
                </Pressable>
              </Link>
              <Link
                href={{
                  pathname: '/(app)/ai-flashcards',
                  params: { resourceId: importedResource.id },
                }}
                asChild
              >
                <Pressable style={styles.secondaryBtn}>
                  <Text style={styles.btnText}>Flashcards</Text>
                </Pressable>
              </Link>
              <Link
                href={{
                  pathname: '/(app)/ai-quiz',
                  params: { resourceId: importedResource.id, qType: 'MCQ_SINGLE' },
                }}
                asChild
              >
                <Pressable style={styles.secondaryBtn}>
                  <Text style={styles.btnText}>NEET MCQs</Text>
                </Pressable>
              </Link>
              <Pressable
                onPress={() => void handleMarkDone(importedResource)}
                style={styles.secondaryBtn}
              >
                <Text style={styles.btnText}>Mark Completed</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {detection ? (
          <View style={styles.card}>
            <Text style={styles.badge}>
              {detection.platformName} • {detection.lectureType} • {detection.accessState}
            </Text>
            {detection.suggestedTitle ? (
              <Text style={styles.itemTitle}>{detection.suggestedTitle}</Text>
            ) : null}
            <Text style={styles.body}>{detection.statusNote}</Text>
          </View>
        ) : null}

        <Text style={styles.sectionTitle}>
          Imported Lectures &amp; Media ({history.length})
        </Text>
        {history.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.body}>
              No imported lecture URLs or media yet. Paste a link or upload audio/video above.
            </Text>
          </View>
        ) : (
          history.map((item) => (
            <View key={item.id} style={styles.card}>
              <Text style={styles.badge}>
                {item.sourcePlatform ?? item.resourceType} • {item.processingStatus}
                {item.transcript ? ` • Transcript: ${item.transcript.availabilityStatus}` : ''}
              </Text>
              <Text style={styles.itemTitle}>{item.title}</Text>
              <View style={styles.historyActions}>
                <Link
                  href={{ pathname: '/(app)/resource-detail', params: { id: item.id } }}
                  asChild
                >
                  <Pressable style={styles.primaryBtn}>
                    <Text style={styles.btnText}>Open Notes</Text>
                  </Pressable>
                </Link>
                <Link
                  href={{ pathname: '/(app)/ai-tutor', params: { resourceId: item.id } }}
                  asChild
                >
                  <Pressable style={styles.secondaryBtn}>
                    <Text style={styles.btnText}>Ask AI</Text>
                  </Pressable>
                </Link>
                <Pressable onPress={() => void handleRetry(item.id)} style={styles.secondaryBtn}>
                  <Text style={styles.btnText}>Retry</Text>
                </Pressable>
                <Pressable onPress={() => void handleDelete(item.id)} style={styles.clearBtn}>
                  <Text style={styles.clearText}>Delete</Text>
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
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(197, 215, 255, 0.16)',
  },
  backBtn: { padding: 6 },
  title: { color: '#FFF', fontSize: 18, fontWeight: '700' },
  subtitle: { color: BRAND_COLORS.lightBlue, fontSize: 11 },
  scroll: { padding: 16, paddingBottom: 40 },
  tabRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: BRAND_COLORS.navySecondary,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.2)',
  },
  tabBtnActive: {
    backgroundColor: BRAND_COLORS.electricBlue,
    borderColor: BRAND_COLORS.electricBlue,
  },
  tabText: { color: '#FFF', fontSize: 13, fontWeight: '700' },
  card: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.2)',
    marginBottom: 12,
  },
  warnCard: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.5)',
    marginBottom: 12,
  },
  warnHeading: { color: '#FDE68A', fontSize: 14, fontWeight: '700', marginBottom: 4 },
  label: { color: BRAND_COLORS.lightBlue, fontSize: 12, fontWeight: '600', marginBottom: 6 },
  input: {
    backgroundColor: BRAND_COLORS.navyPrimary,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.28)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#FFF',
    fontSize: 13,
    marginBottom: 10,
  },
  chipRow: { gap: 6, paddingBottom: 8 },
  chip: {
    backgroundColor: BRAND_COLORS.navyPrimary,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.2)',
  },
  chipActive: { backgroundColor: '#FFF', borderColor: '#FFF' },
  chipText: { color: BRAND_COLORS.lightBlue, fontSize: 11, fontWeight: '600' },
  chipTextActive: { color: BRAND_COLORS.navyPrimary, fontWeight: '700' },
  btnGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  primaryBtn: {
    backgroundColor: BRAND_COLORS.electricBlue,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  secondaryBtn: {
    backgroundColor: BRAND_COLORS.navyPrimary,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.3)',
  },
  clearBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.16)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  btnText: { color: '#FFF', fontSize: 12, fontWeight: '700' },
  clearText: { color: '#FCA5A5', fontSize: 12, fontWeight: '700' },
  progressBox: { marginTop: 12 },
  progressLabel: { color: BRAND_COLORS.lightBlue, fontSize: 11, marginBottom: 4 },
  progressTrack: {
    height: 6,
    borderRadius: 99,
    backgroundColor: BRAND_COLORS.navyPrimary,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: BRAND_COLORS.electricBlue },
  errorBox: {
    backgroundColor: '#FEE2E2',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  errorText: { color: '#991B1B', fontSize: 12 },
  successBox: {
    backgroundColor: '#D1FAE5',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  successText: { color: '#065F46', fontSize: 12 },
  badge: { color: BRAND_COLORS.electricBlue, fontSize: 11, fontWeight: '700' },
  itemTitle: { color: '#FFF', fontSize: 15, fontWeight: '700', marginTop: 4 },
  body: { color: BRAND_COLORS.lightBlue, fontSize: 12, marginTop: 4, lineHeight: 18 },
  sectionTitle: { color: '#FFF', fontSize: 15, fontWeight: '700', marginVertical: 8 },
  historyActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
});
