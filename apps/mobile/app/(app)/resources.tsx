import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type LearningResourceDTO,
  type ResourceFolderDTO,
} from '@universal-ai-learning/shared';
import * as DocumentPicker from 'expo-document-picker';
import { Link, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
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

const TYPE_FILTERS = ['', 'PDF', 'DOCX', 'PPTX', 'TXT', 'IMAGE', 'YOUTUBE_LINK', 'PERSONAL_NOTE'];

export default function MobileResourcesScreen() {
  const router = useRouter();
  const [resources, setResources] = useState<LearningResourceDTO[]>([]);
  const [folders, setFolders] = useState<ResourceFolderDTO[]>([]);
  const [search, setSearch] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [selectedFolder, setSelectedFolder] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [lastPickedAsset, setLastPickedAsset] =
    useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [duplicateNotice, setDuplicateNotice] = useState(false);

  const [showLinkBox, setShowLinkBox] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkTitle, setLinkTitle] = useState('');

  const [showNoteBox, setShowNoteBox] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadLibrary = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set('q', search.trim());
        if (selectedType) params.set('type', selectedType);
        if (selectedFolder) params.set('folderId', selectedFolder);

        const [resList, folderList] = await Promise.all([
          mobileApiRequest<LearningResourceDTO[]>(
            `/resources?${params.toString()}`,
            { method: 'GET' },
          ),
          mobileApiRequest<ResourceFolderDTO[]>('/folders', { method: 'GET' }),
        ]);
        setResources(resList);
        setFolders(folderList);
      } catch (err) {
        setError(
          err instanceof MobileApiError
            ? err.message
            : 'Unable to reach Resource Library backend.',
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [search, selectedFolder, selectedType],
  );

  useEffect(() => {
    const t = setTimeout(() => {
      void loadLibrary(false);
    }, 200);
    return () => clearTimeout(t);
  }, [loadLibrary]);

  async function uploadAsset(
    asset: DocumentPicker.DocumentPickerAsset,
    allowDuplicate = false,
  ) {
    setError(null);
    setMessage(null);
    setDuplicateNotice(false);
    setUploadProgress(0);

    const formData = new FormData();
    formData.append('file', {
      uri: asset.uri,
      name: asset.name ?? 'document',
      type: asset.mimeType ?? 'application/octet-stream',
    } as unknown as Blob);
    if (selectedFolder) formData.append('folderId', selectedFolder);
    if (allowDuplicate) formData.append('allowDuplicate', 'true');

    try {
      const created = await uploadMobileResourceWithProgress<LearningResourceDTO>(
        '/resources/upload',
        formData,
        setUploadProgress,
      );
      setUploadProgress(null);
      setLastPickedAsset(null);
      setMessage(`Uploaded "${created.title}" (${created.processingStatus}).`);
      await loadLibrary(false);
    } catch (err) {
      setUploadProgress(null);
      if (err instanceof MobileApiError && err.status === 409) {
        setDuplicateNotice(true);
        setLastPickedAsset(asset);
      }
      setError(err instanceof MobileApiError ? err.message : 'Upload failed');
    }
  }

  async function handlePickDocument() {
    const result = await DocumentPicker.getDocumentAsync({
      type: [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'text/plain',
        'image/*',
      ],
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.[0]) return;
    await uploadAsset(result.assets[0], false);
  }

  async function handleAddExternalLink() {
    if (!linkUrl.trim()) return;
    setError(null);
    setMessage(null);
    try {
      const created = await mobileApiRequest<LearningResourceDTO>(
        '/resources/external',
        {
          method: 'POST',
          body: JSON.stringify({
            url: linkUrl.trim(),
            title: linkTitle.trim() || undefined,
            folderId: selectedFolder || null,
          }),
        },
      );
      setLinkUrl('');
      setLinkTitle('');
      setShowLinkBox(false);
      setMessage(`Saved "${created.title}".`);
      await loadLibrary(false);
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Could not add URL');
    }
  }

  async function handleAddNote() {
    if (!noteTitle.trim()) return;
    setError(null);
    setMessage(null);
    try {
      const created = await mobileApiRequest<LearningResourceDTO>(
        '/resources/note',
        {
          method: 'POST',
          body: JSON.stringify({
            title: noteTitle.trim(),
            resourceType: 'PERSONAL_NOTE',
            contentText: noteBody.trim() || undefined,
            folderId: selectedFolder || null,
          }),
        },
      );
      setNoteTitle('');
      setNoteBody('');
      setShowNoteBox(false);
      setMessage(`Saved note "${created.title}".`);
      await loadLibrary(false);
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Could not save note');
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#FFF" />
        </Pressable>
        <View style={styles.flex}>
          <Text style={styles.title}>My Learning Library</Text>
          <Text style={styles.subtitle}>PDF, DOCX, PPTX, OCR, YouTube &amp; Batch URLs</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadLibrary(true)}
            tintColor={BRAND_COLORS.electricBlue}
          />
        }
      >
        <View style={styles.actionsRow}>
          <Link href="/(app)/import-material" asChild>
            <Pressable style={styles.primaryBtn}>
              <Ionicons name="logo-youtube" size={18} color="#FFF" />
              <Text style={styles.primaryText}>Import URL</Text>
            </Pressable>
          </Link>
          <Pressable onPress={() => void handlePickDocument()} style={styles.secondaryBtn}>
            <Ionicons name="cloud-upload-outline" size={18} color="#FFF" />
            <Text style={styles.secondaryText}>Upload File</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setShowLinkBox((v) => !v);
              setShowNoteBox(false);
            }}
            style={styles.secondaryBtn}
          >
            <Ionicons name="link-outline" size={18} color="#FFF" />
            <Text style={styles.secondaryText}>Add URL</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setShowNoteBox((v) => !v);
              setShowLinkBox(false);
            }}
            style={styles.secondaryBtn}
          >
            <Ionicons name="document-text-outline" size={18} color="#FFF" />
            <Text style={styles.secondaryText}>Note</Text>
          </Pressable>
        </View>

        {uploadProgress !== null ? (
          <View style={styles.progressBox}>
            <Text style={styles.progressText}>Uploading... {uploadProgress}%</Text>
            <View style={styles.progressTrack}>
              <View
                style={[styles.progressFill, { width: `${uploadProgress}%` }]}
              />
            </View>
          </View>
        ) : null}

        {message ? <Text style={styles.successBox}>{message}</Text> : null}
        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            {duplicateNotice && lastPickedAsset ? (
              <Pressable
                onPress={() => void uploadAsset(lastPickedAsset, true)}
                style={styles.dupBtn}
              >
                <Text style={styles.dupBtnText}>Upload Duplicate Anyway</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {showLinkBox ? (
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>Add YouTube or Study URL</Text>
            <TextInput
              value={linkUrl}
              onChangeText={setLinkUrl}
              placeholder="https://www.youtube.com/watch?v=..."
              autoCapitalize="none"
              style={styles.formInput}
            />
            <TextInput
              value={linkTitle}
              onChangeText={setLinkTitle}
              placeholder="Custom title (optional)"
              style={styles.formInput}
            />
            <Pressable onPress={() => void handleAddExternalLink()} style={styles.primaryBtn}>
              <Text style={styles.primaryText}>Save Learning Link</Text>
            </Pressable>
          </View>
        ) : null}

        {showNoteBox ? (
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>Create Study Note</Text>
            <TextInput
              value={noteTitle}
              onChangeText={setNoteTitle}
              placeholder="Note title"
              style={styles.formInput}
            />
            <TextInput
              value={noteBody}
              onChangeText={setNoteBody}
              placeholder="Write your notes..."
              multiline
              style={[styles.formInput, { minHeight: 80, textAlignVertical: 'top' }]}
            />
            <Pressable onPress={() => void handleAddNote()} style={styles.primaryBtn}>
              <Text style={styles.primaryText}>Save Note</Text>
            </Pressable>
          </View>
        ) : null}

        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search resources or extracted text..."
          placeholderTextColor="#94A3B8"
          style={styles.searchInput}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {TYPE_FILTERS.map((t) => {
            const active = selectedType === t;
            return (
              <Pressable
                key={t || 'ALL'}
                onPress={() => setSelectedType(t)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {t || 'ALL'}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {folders.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
          >
            <Pressable
              onPress={() => setSelectedFolder('')}
              style={[styles.chip, !selectedFolder && styles.chipActive]}
            >
              <Text style={[styles.chipText, !selectedFolder && styles.chipTextActive]}>
                All Folders
              </Text>
            </Pressable>
            {folders.map((f) => {
              const active = selectedFolder === f.id;
              return (
                <Pressable
                  key={f.id}
                  onPress={() => setSelectedFolder(f.id)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {f.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {loading ? (
          <ActivityIndicator color={BRAND_COLORS.electricBlue} style={styles.loader} />
        ) : resources.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No Resources Yet</Text>
            <Text style={styles.emptyBody}>
              Tap &quot;Upload File&quot; to pick a PDF, DOCX, PPTX, TXT, or image from
              your Android device.
            </Text>
          </View>
        ) : (
          resources.map((r) => (
            <Link
              key={r.id}
              href={{
                pathname: '/(app)/resource-detail',
                params: { id: r.id },
              }}
              asChild
            >
              <Pressable style={styles.itemCard}>
                <View style={styles.itemTop}>
                  <Text style={styles.itemType}>
                    {r.sourcePlatform ? `${r.sourcePlatform} • ${r.resourceType}` : r.resourceType}
                  </Text>
                  <Text style={styles.itemStatus}>{r.processingStatus}</Text>
                </View>
                <Text style={styles.itemTitle}>{r.title}</Text>
                {r.transcript ? (
                  <Text style={styles.itemDesc}>
                    Transcript: {r.transcript.availabilityStatus}
                  </Text>
                ) : null}
                {r.description ? (
                  <Text style={styles.itemDesc} numberOfLines={2}>
                    {r.description}
                  </Text>
                ) : null}
              </Pressable>
            </Link>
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
  actionsRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  primaryBtn: {
    flex: 1.3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: BRAND_COLORS.electricBlue,
    borderRadius: 12,
    minHeight: 46,
    paddingHorizontal: 10,
  },
  primaryText: { color: '#FFF', fontWeight: '700', fontSize: 13 },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 12,
    minHeight: 46,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.25)',
  },
  secondaryText: { color: '#FFF', fontWeight: '600', fontSize: 12 },
  progressBox: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  progressText: { color: '#FFF', fontSize: 12, marginBottom: 6 },
  progressTrack: {
    height: 6,
    backgroundColor: BRAND_COLORS.navyPrimary,
    borderRadius: 99,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: BRAND_COLORS.electricBlue },
  successBox: {
    backgroundColor: '#D1FAE5',
    color: '#065F46',
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
  errorBox: {
    backgroundColor: '#FEE2E2',
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
  errorText: { color: '#991B1B', fontSize: 12 },
  dupBtn: {
    marginTop: 8,
    backgroundColor: BRAND_COLORS.navyPrimary,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignSelf: 'flex-start',
  },
  dupBtnText: { color: '#FFF', fontSize: 12, fontWeight: '700' },
  formCard: {
    backgroundColor: '#F4F8FF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
  },
  formTitle: {
    color: BRAND_COLORS.navyPrimary,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 10,
  },
  formInput: {
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: BRAND_COLORS.lightBlue,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
    color: BRAND_COLORS.navyPrimary,
  },
  searchInput: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.25)',
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 46,
    color: '#FFF',
    marginBottom: 10,
  },
  filterRow: { gap: 8, paddingBottom: 10 },
  chip: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.2)',
  },
  chipActive: { backgroundColor: '#FFF', borderColor: '#FFF' },
  chipText: { color: BRAND_COLORS.lightBlue, fontSize: 11, fontWeight: '600' },
  chipTextActive: { color: BRAND_COLORS.navyPrimary, fontWeight: '700' },
  loader: { marginVertical: 20 },
  emptyCard: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
  },
  emptyTitle: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  emptyBody: {
    color: BRAND_COLORS.lightBlue,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
  },
  itemCard: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.2)',
    marginBottom: 10,
  },
  itemTop: { flexDirection: 'row', justifyContent: 'space-between' },
  itemType: { color: BRAND_COLORS.electricBlue, fontSize: 11, fontWeight: '700' },
  itemStatus: { color: BRAND_COLORS.lightBlue, fontSize: 11, fontWeight: '600' },
  itemTitle: { color: '#FFF', fontSize: 15, fontWeight: '700', marginTop: 4 },
  itemDesc: { color: BRAND_COLORS.lightBlue, fontSize: 12, marginTop: 4 },
});
