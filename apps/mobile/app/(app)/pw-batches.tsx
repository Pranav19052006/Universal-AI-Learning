import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type BatchLinkItemType,
  type ConnectedBatchDTO,
  type ImportedMaterialCategory,
  type PWUrlValidationResultDTO,
} from '@universal-ai-learning/shared';
import * as DocumentPicker from 'expo-document-picker';
import { Link, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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

type MobilePwTab = 'BATCHES' | 'NOTES' | 'DPP' | 'HISTORY';

const EXAM_CATEGORIES = ['NEET', 'JEE', 'FOUNDATION', 'BOARDS', 'OTHER'] as const;

export default function MobilePwBatchesScreen() {
  const router = useRouter();
  const [batches, setBatches] = useState<ConnectedBatchDTO[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [activeTab, setActiveTab] = useState<MobilePwTab>('BATCHES');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Batch connect form (no PW credentials)
  const [batchUrl, setBatchUrl] = useState('');
  const [batchName, setBatchName] = useState('');
  const [examCategory, setExamCategory] = useState<string>('NEET');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [subjectsInput, setSubjectsInput] = useState('Physics, Chemistry, Biology');
  const [validation, setValidation] = useState<PWUrlValidationResultDTO | null>(null);

  // Organization & import inputs
  const [chapterTitle, setChapterTitle] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkType, setLinkType] = useState<BatchLinkItemType>('LECTURE');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [matCategory, setMatCategory] =
    useState<ImportedMaterialCategory>('PW_PDF_NOTES');
  const [uploading, setUploading] = useState(false);

  const loadBatches = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await mobileApiRequest<ConnectedBatchDTO[]>(
        '/integrations/pw/batches',
        { method: 'GET' },
      );
      setBatches(list);
      if (list.length > 0) {
        setSelectedBatchId((prev) =>
          list.some((b) => b.id === prev) ? prev : list[0].id,
        );
      } else {
        setSelectedBatchId('');
      }
    } catch (err) {
      setError(
        err instanceof MobileApiError ? err.message : 'Unable to load PW batches.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBatches();
  }, [loadBatches]);

  const activeBatch = useMemo(
    () => batches.find((b) => b.id === selectedBatchId) ?? null,
    [batches, selectedBatchId],
  );

  async function handleValidateUrl() {
    if (!batchUrl.trim()) return;
    setError(null);
    try {
      const res = await mobileApiRequest<PWUrlValidationResultDTO>(
        '/integrations/pw/validate-url',
        {
          method: 'POST',
          body: JSON.stringify({ url: batchUrl.trim() }),
        },
      );
      setValidation(res);
      if (res.valid && res.suggestedBatchName && !batchName.trim()) {
        setBatchName(res.suggestedBatchName);
      }
    } catch (err) {
      setError(
        err instanceof MobileApiError ? err.message : 'URL validation failed.',
      );
    }
  }

  async function handleSaveBatch() {
    if (!batchName.trim() || !batchUrl.trim()) {
      setError('Enter Batch Name and official PW Batch URL.');
      return;
    }
    setError(null);
    setMessage(null);
    try {
      const created = await mobileApiRequest<ConnectedBatchDTO>(
        '/integrations/pw/batches',
        {
          method: 'POST',
          body: JSON.stringify({
            batchName: batchName.trim(),
            batchUrl: batchUrl.trim(),
            examCategory,
            startDate: startDate.trim() || null,
            endDate: endDate.trim() || null,
            subjects: subjectsInput
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
          }),
        },
      );
      setBatchName('');
      setBatchUrl('');
      setValidation(null);
      setSelectedBatchId(created.id);
      setMessage(`Connected "${created.batchName}".`);
      await loadBatches();
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Could not save batch.');
    }
  }

  async function handleDisconnect(batch: ConnectedBatchDTO) {
    const nextStatus = batch.status === 'CONNECTED' ? 'DISCONNECTED' : 'CONNECTED';
    await mobileApiRequest(`/integrations/pw/batches/${batch.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    await loadBatches();
  }

  async function handleDeleteBatch(id: string) {
    Alert.alert('Remove Connected Batch', 'Remove this PW batch entry?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          void mobileApiRequest(`/integrations/pw/batches/${id}`, {
            method: 'DELETE',
          }).then(() => loadBatches());
        },
      },
    ]);
  }

  async function handleAddChapterToFirstSubject() {
    if (!activeBatch || !chapterTitle.trim()) return;
    const sub = activeBatch.subjects[0];
    if (!sub) {
      setError('Save batch with at least one subject first.');
      return;
    }
    await mobileApiRequest(`/integrations/pw/subjects/${sub.id}/chapters`, {
      method: 'POST',
      body: JSON.stringify({ title: chapterTitle.trim() }),
    });
    setChapterTitle('');
    await loadBatches();
  }

  async function handleAddLink() {
    if (!activeBatch || !linkTitle.trim() || !linkUrl.trim()) return;
    setError(null);
    try {
      await mobileApiRequest(`/integrations/pw/batches/${activeBatch.id}/links`, {
        method: 'POST',
        body: JSON.stringify({
          itemType: linkType,
          title: linkTitle.trim(),
          externalUrl: linkUrl.trim(),
        }),
      });
      setLinkTitle('');
      setLinkUrl('');
      await loadBatches();
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Could not save link.');
    }
  }

  async function handleUploadAuthorizedFile() {
    if (!activeBatch) return;
    const picked = await DocumentPicker.getDocumentAsync({
      type: [
        'application/pdf',
        'text/plain',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        '*/*',
      ],
      copyToCacheDirectory: true,
    });
    if (picked.canceled || !picked.assets?.[0]) return;
    const asset = picked.assets[0];
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', {
        uri: asset.uri,
        name: asset.name,
        type: asset.mimeType ?? 'application/pdf',
      } as unknown as Blob);
      fd.append('materialCategory', matCategory);
      if (noteTitle.trim()) fd.append('title', noteTitle.trim());
      fd.append('rightsAttested', 'true');
      await uploadMobileResourceWithProgress(
        `/integrations/pw/batches/${activeBatch.id}/materials`,
        fd,
        () => {},
      );
      setNoteTitle('');
      setMessage(`Imported "${asset.name}" for AI Notes, Mind Maps & Quizzes.`);
      await loadBatches();
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  async function handleSavePersonalNote() {
    if (!activeBatch || !noteBody.trim()) return;
    setUploading(true);
    setError(null);
    try {
      await mobileApiRequest(
        `/integrations/pw/batches/${activeBatch.id}/materials`,
        {
          method: 'POST',
          body: JSON.stringify({
            title: noteTitle.trim() || `${activeBatch.batchName} Notes`,
            materialCategory: 'PERSONAL_NOTE',
            contentText: noteBody.trim(),
            rightsAttested: true,
          }),
        },
      );
      setNoteBody('');
      setNoteTitle('');
      setMessage('Saved personal notes & indexed for Gemini AI.');
      await loadBatches();
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Save failed.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#FFF" />
        </Pressable>
        <View style={styles.flex}>
          <Text style={styles.title}>My Connected Batches</Text>
          <Text style={styles.subtitle}>Physics Wallah • Orange-Blue Companion</Text>
        </View>
        <Pressable
          onPress={() =>
            void Linking.openURL(activeBatch?.batchUrl || 'https://www.pw.live')
          }
          style={styles.openPwBtn}
        >
          <Text style={styles.btnText}>Open PW</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Connect Batch Form */}
        <View style={styles.pwCard}>
          <Text style={styles.sectionTitle}>Connect Physics Wallah Batch</Text>
          <Text style={styles.helperText}>
            Zero PW passwords, OTPs, or cookies collected. Validate PW URL and save
            your enrolled batch workspace.
          </Text>
          <TextInput
            value={batchUrl}
            onChangeText={setBatchUrl}
            autoCapitalize="none"
            placeholder="https://www.pw.live/study/batches/..."
            placeholderTextColor="#94A3B8"
            style={styles.input}
          />
          <TextInput
            value={batchName}
            onChangeText={setBatchName}
            placeholder="Batch Name (e.g. Arjuna NEET 2026)"
            placeholderTextColor="#94A3B8"
            style={styles.input}
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {EXAM_CATEGORIES.map((cat) => (
              <Pressable
                key={cat}
                onPress={() => setExamCategory(cat)}
                style={[styles.chip, examCategory === cat && styles.chipActive]}
              >
                <Text
                  style={[
                    styles.chipText,
                    examCategory === cat && styles.chipTextActive,
                  ]}
                >
                  {cat}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          <View style={styles.rowGap}>
            <TextInput
              value={startDate}
              onChangeText={setStartDate}
              placeholder="Start YYYY-MM-DD"
              placeholderTextColor="#94A3B8"
              style={[styles.input, styles.flex]}
            />
            <TextInput
              value={endDate}
              onChangeText={setEndDate}
              placeholder="End YYYY-MM-DD"
              placeholderTextColor="#94A3B8"
              style={[styles.input, styles.flex]}
            />
          </View>
          <TextInput
            value={subjectsInput}
            onChangeText={setSubjectsInput}
            placeholder="Subjects (comma separated)"
            placeholderTextColor="#94A3B8"
            style={styles.input}
          />

          <View style={styles.btnRow}>
            <Pressable onPress={() => void handleValidateUrl()} style={styles.blueBtn}>
              <Text style={styles.btnText}>Validate PW URL</Text>
            </Pressable>
            <Pressable onPress={() => void handleSaveBatch()} style={styles.orangeBtn}>
              <Text style={styles.btnText}>Save Batch</Text>
            </Pressable>
          </View>

          {validation ? (
            <Text style={styles.helperText}>
              {validation.domain}: {validation.message}
            </Text>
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

        {loading ? (
          <ActivityIndicator color={BRAND_COLORS.orangeAccent} />
        ) : batches.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.body}>
              No PW batches connected yet. Save a batch above to unlock organisation.
            </Text>
          </View>
        ) : (
          <>
            {/* Batch selector pills */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {batches.map((b) => (
                <Pressable
                  key={b.id}
                  onPress={() => setSelectedBatchId(b.id)}
                  style={[styles.chip, b.id === activeBatch?.id && styles.chipActive]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      b.id === activeBatch?.id && styles.chipTextActive,
                    ]}
                  >
                    {b.batchName} ({b.examCategory})
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            {activeBatch ? (
              <>
                <View style={styles.card}>
                  <Text style={styles.badge}>
                    {activeBatch.examCategory} • {activeBatch.status}
                    {activeBatch.progress
                      ? ` • ${activeBatch.progress.completionPercent}% Progress`
                      : ''}
                  </Text>
                  <Text style={styles.batchHeading}>{activeBatch.batchName}</Text>
                  <View style={styles.btnRow}>
                    <Pressable
                      onPress={() => void Linking.openURL(activeBatch.batchUrl)}
                      style={styles.orangeBtn}
                    >
                      <Text style={styles.btnText}>Open in Physics Wallah</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => void handleDisconnect(activeBatch)}
                      style={styles.blueBtn}
                    >
                      <Text style={styles.btnText}>
                        {activeBatch.status === 'CONNECTED' ? 'Disconnect' : 'Reconnect'}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => void handleDeleteBatch(activeBatch.id)}
                      style={styles.deleteBtn}
                    >
                      <Text style={styles.deleteText}>Remove</Text>
                    </Pressable>
                  </View>
                </View>

                {/* Workspace Section Switcher */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipRow}
                >
                  {(
                    [
                      ['BATCHES', 'Subjects & Lectures'],
                      ['NOTES', 'Imported Notes & AI'],
                      ['DPP', 'DPP Library'],
                      ['HISTORY', 'Revision History'],
                    ] as const
                  ).map(([k, label]) => (
                    <Pressable
                      key={k}
                      onPress={() => setActiveTab(k)}
                      style={[styles.chip, activeTab === k && styles.chipActive]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          activeTab === k && styles.chipTextActive,
                        ]}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>

                {activeTab === 'BATCHES' && (
                  <View style={styles.card}>
                    <Text style={styles.sectionTitle}>
                      Subjects ({activeBatch.subjects.length}) &amp; Chapters
                    </Text>
                    {activeBatch.subjects.map((sub) => (
                      <Text key={sub.id} style={styles.body}>
                        • {sub.name} ({sub.chapters.length} chapters)
                      </Text>
                    ))}
                    <View style={[styles.rowGap, { marginTop: 10 }]}>
                      <TextInput
                        value={chapterTitle}
                        onChangeText={setChapterTitle}
                        placeholder="Add chapter..."
                        placeholderTextColor="#94A3B8"
                        style={[styles.input, styles.flex]}
                      />
                      <Pressable
                        onPress={() => void handleAddChapterToFirstSubject()}
                        style={styles.orangeBtn}
                      >
                        <Text style={styles.btnText}>+ Chapter</Text>
                      </Pressable>
                    </View>

                    <Text style={[styles.sectionTitle, { marginTop: 12 }]}>
                      Lectures, DPPs &amp; Test References
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.chipRow}
                    >
                      {(['LECTURE', 'DPP', 'TEST', 'NOTE'] as BatchLinkItemType[]).map(
                        (t) => (
                          <Pressable
                            key={t}
                            onPress={() => setLinkType(t)}
                            style={[styles.chip, linkType === t && styles.chipActive]}
                          >
                            <Text
                              style={[
                                styles.chipText,
                                linkType === t && styles.chipTextActive,
                              ]}
                            >
                              {t}
                            </Text>
                          </Pressable>
                        ),
                      )}
                    </ScrollView>
                    <TextInput
                      value={linkTitle}
                      onChangeText={setLinkTitle}
                      placeholder="Link title"
                      placeholderTextColor="#94A3B8"
                      style={styles.input}
                    />
                    <TextInput
                      value={linkUrl}
                      onChangeText={setLinkUrl}
                      autoCapitalize="none"
                      placeholder="https://www.pw.live/..."
                      placeholderTextColor="#94A3B8"
                      style={styles.input}
                    />
                    <Pressable onPress={() => void handleAddLink()} style={styles.blueBtn}>
                      <Text style={styles.btnText}>Save Reference Link</Text>
                    </Pressable>

                    {activeBatch.links.filter((l) => l.itemType === 'LECTURE').length >
                    0 ? (
                      <View style={{ marginTop: 14 }}>
                        <Text style={styles.sectionTitle}>Saved Batch Lectures</Text>
                        {activeBatch.links
                          .filter((l) => l.itemType === 'LECTURE')
                          .map((lec) => (
                            <View key={lec.id} style={styles.subCard}>
                              <Text style={styles.badge}>
                                {lec.subjectName || activeBatch.examCategory}
                                {lec.teacherName ? ` • ${lec.teacherName}` : ''}
                                {lec.durationMinutes
                                  ? ` • ${lec.durationMinutes} min`
                                  : ''}
                              </Text>
                              <Text style={styles.batchHeading}>{lec.title}</Text>
                              <View style={styles.btnRow}>
                                <Link
                                  href={{
                                    pathname: './lecture-classroom',
                                    params: {
                                      title: lec.title,
                                      url: lec.externalUrl,
                                      teacher: lec.teacherName ?? '',
                                      durationMinutes: String(lec.durationMinutes ?? ''),
                                      resourceId: lec.resourceId ?? '',
                                      batchName: activeBatch.batchName,
                                      mode: 'PW_BATCH',
                                    },
                                  }}
                                  asChild
                                >
                                  <Pressable style={styles.orangeBtn}>
                                    <Text style={styles.btnText}>Open Classroom</Text>
                                  </Pressable>
                                </Link>
                                <Pressable
                                  onPress={() => void Linking.openURL(lec.externalUrl)}
                                  style={styles.blueBtn}
                                >
                                  <Text style={styles.btnText}>Open PW Lecture</Text>
                                </Pressable>
                              </View>
                            </View>
                          ))}
                      </View>
                    ) : null}
                  </View>
                )}

                {activeTab === 'NOTES' && (
                  <View style={styles.card}>
                    <Text style={styles.sectionTitle}>
                      Import Authorised Files &amp; Generate AI Study Tools
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.chipRow}
                    >
                      {(
                        [
                          'PW_PDF_NOTES',
                          'DPP_PDF',
                          'STUDY_MATERIAL',
                          'TRANSCRIPT',
                          'PERSONAL_NOTE',
                        ] as ImportedMaterialCategory[]
                      ).map((cat) => (
                        <Pressable
                          key={cat}
                          onPress={() => setMatCategory(cat)}
                          style={[styles.chip, matCategory === cat && styles.chipActive]}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              matCategory === cat && styles.chipTextActive,
                            ]}
                          >
                            {cat.replace('_', ' ')}
                          </Text>
                        </Pressable>
                      ))}
                    </ScrollView>
                    <TextInput
                      value={noteTitle}
                      onChangeText={setNoteTitle}
                      placeholder="Material or Note Title"
                      placeholderTextColor="#94A3B8"
                      style={styles.input}
                    />
                    <TextInput
                      value={noteBody}
                      onChangeText={setNoteBody}
                      multiline
                      placeholder="Personal notes or permitted transcript..."
                      placeholderTextColor="#94A3B8"
                      style={[styles.input, { minHeight: 74, textAlignVertical: 'top' }]}
                    />
                    <View style={styles.btnRow}>
                      <Pressable
                        onPress={() => void handleUploadAuthorizedFile()}
                        disabled={uploading}
                        style={styles.orangeBtn}
                      >
                        <Text style={styles.btnText}>
                          {uploading ? 'Uploading...' : 'Upload PDF / DOCX / TXT'}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => void handleSavePersonalNote()}
                        disabled={uploading}
                        style={styles.blueBtn}
                      >
                        <Text style={styles.btnText}>Save Personal Note</Text>
                      </Pressable>
                    </View>

                    {activeBatch.importedMaterials.map((mat) => (
                      <View key={mat.id} style={styles.subCard}>
                        <Text style={styles.badge}>
                          {mat.materialCategory} • {mat.processingStatus}
                        </Text>
                        <Text style={styles.batchHeading}>{mat.title}</Text>
                        <View style={styles.btnRow}>
                          <Link
                            href={{
                              pathname: '/(app)/ai-notes',
                              params: { resourceId: mat.resourceId, format: 'VERY_SHORT' },
                            }}
                            asChild
                          >
                            <Pressable style={styles.blueBtn}>
                              <Text style={styles.btnText}>AI Notes</Text>
                            </Pressable>
                          </Link>
                          <Link
                            href={{
                              pathname: '/(app)/ai-quiz',
                              params: { resourceId: mat.resourceId, qType: 'MCQ_SINGLE' },
                            }}
                            asChild
                          >
                            <Pressable style={styles.orangeBtn}>
                              <Text style={styles.btnText}>AI Quiz</Text>
                            </Pressable>
                          </Link>
                          <Link
                            href={{
                              pathname: '/(app)/ai-tutor',
                              params: { resourceId: mat.resourceId },
                            }}
                            asChild
                          >
                            <Pressable style={styles.blueBtn}>
                              <Text style={styles.btnText}>Ask AI</Text>
                            </Pressable>
                          </Link>
                        </View>
                      </View>
                    ))}
                  </View>
                )}

                {activeTab === 'DPP' && (
                  <View style={styles.card}>
                    <Text style={styles.sectionTitle}>DPP Library</Text>
                    {activeBatch.links
                      .filter((l) => l.itemType === 'DPP')
                      .map((l) => (
                        <Pressable
                          key={l.id}
                          onPress={() => void Linking.openURL(l.externalUrl)}
                          style={styles.subCard}
                        >
                          <Text style={styles.batchHeading}>{l.title}</Text>
                          <Text style={styles.helperText}>Open DPP in PW ↗</Text>
                        </Pressable>
                      ))}
                  </View>
                )}

                {activeTab === 'HISTORY' && (
                  <View style={styles.card}>
                    <Text style={styles.sectionTitle}>
                      Revision History ({activeBatch.revisionHistory.length})
                    </Text>
                    {activeBatch.revisionHistory.map((h) => (
                      <View key={h.id} style={styles.subCard}>
                        <Text style={styles.badge}>{h.subtitle}</Text>
                        <Text style={styles.batchHeading}>{h.title}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </>
            ) : null}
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
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(249, 115, 22, 0.28)',
  },
  backBtn: { padding: 6 },
  title: { color: '#FFF', fontSize: 17, fontWeight: '700' },
  subtitle: { color: '#FDBA74', fontSize: 11 },
  openPwBtn: {
    backgroundColor: BRAND_COLORS.orangeAccent,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  scroll: { padding: 16, paddingBottom: 40 },
  pwCard: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 16,
    padding: 15,
    borderWidth: 2,
    borderColor: BRAND_COLORS.orangeAccent,
    marginBottom: 12,
  },
  card: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.2)',
    marginBottom: 12,
  },
  subCard: {
    backgroundColor: BRAND_COLORS.navyPrimary,
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.16)',
  },
  sectionTitle: { color: '#FFF', fontSize: 15, fontWeight: '700', marginBottom: 6 },
  helperText: { color: '#FDBA74', fontSize: 11, marginBottom: 8, lineHeight: 16 },
  input: {
    backgroundColor: BRAND_COLORS.navyPrimary,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.28)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: '#FFF',
    fontSize: 13,
    marginBottom: 8,
  },
  rowGap: { flexDirection: 'row', gap: 8 },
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
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  orangeBtn: {
    backgroundColor: BRAND_COLORS.orangeAccent,
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  blueBtn: {
    backgroundColor: BRAND_COLORS.electricBlue,
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  deleteBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  btnText: { color: '#FFF', fontSize: 12, fontWeight: '700' },
  deleteText: { color: '#FCA5A5', fontSize: 12, fontWeight: '700' },
  errorBox: {
    backgroundColor: '#FEE2E2',
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
  },
  errorText: { color: '#991B1B', fontSize: 12 },
  successBox: {
    backgroundColor: '#D1FAE5',
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
  },
  successText: { color: '#065F46', fontSize: 12 },
  badge: { color: '#FDBA74', fontSize: 11, fontWeight: '700' },
  batchHeading: { color: '#FFF', fontSize: 15, fontWeight: '800', marginVertical: 4 },
  body: { color: BRAND_COLORS.lightBlue, fontSize: 13, marginTop: 4 },
});
