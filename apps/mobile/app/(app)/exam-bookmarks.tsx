import { Ionicons } from '@expo/vector-icons';
import { BRAND_COLORS, type QuestionBookmarkDTO } from '@universal-ai-learning/shared';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StudentText } from '../../src/components/StudentText';
import { mobileExamApi } from '../../src/lib/examApi';

export default function MobileExamBookmarksScreen() {
  const router = useRouter();
  const [bookmarks, setBookmarks] = useState<QuestionBookmarkDTO[]>([]);

  async function refresh() {
    try {
      const res = await mobileExamApi.listBookmarks();
      setBookmarks(res.bookmarks);
    } catch {
      setBookmarks([]);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color="#FFF" />
          </Pressable>
          <View style={styles.flex}>
            <Text style={styles.title}>Bookmarked Questions</Text>
            <Text style={styles.sub}>Personal revision collection</Text>
          </View>
        </View>

        {bookmarks.length === 0 ? (
          <Text style={styles.empty}>No bookmarked questions yet.</Text>
        ) : (
          bookmarks.map((b) => (
            <View key={b.id} style={styles.card}>
              <StudentText text={b.question.stemMarkdown} style={styles.stem} />
              {b.personalNote ? (
                <StudentText text={`Note: ${b.personalNote}`} style={styles.note} />
              ) : null}
              <Pressable
                onPress={async () => {
                  await mobileExamApi.deleteBookmark(b.questionId);
                  await refresh();
                }}
                style={styles.removeBtn}
              >
                <Text style={styles.removeText}>Remove Bookmark</Text>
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
  scroll: { padding: 16, gap: 12 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: BRAND_COLORS.navySecondary, alignItems: 'center', justifyContent: 'center' },
  title: { color: '#FFF', fontSize: 19, fontWeight: '800' },
  sub: { color: BRAND_COLORS.lightBlue, fontSize: 12 },
  empty: { color: BRAND_COLORS.lightBlue, fontSize: 13 },
  card: { backgroundColor: BRAND_COLORS.navySecondary, borderRadius: 14, padding: 14, gap: 8 },
  stem: { color: '#FFF', fontSize: 14 },
  note: { color: '#93C5FD', fontSize: 12 },
  removeBtn: { alignSelf: 'flex-start', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, backgroundColor: 'rgba(239,68,68,0.2)' },
  removeText: { color: '#FCA5A5', fontSize: 12, fontWeight: '600' },
});
