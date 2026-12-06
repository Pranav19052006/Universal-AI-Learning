import { Ionicons } from '@expo/vector-icons';
import { BRAND_COLORS, type IncorrectQuestionDTO } from '@universal-ai-learning/shared';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StudentText } from '../../src/components/StudentText';
import { mobileExamApi } from '../../src/lib/examApi';

export default function MobileIncorrectQuestionsScreen() {
  const router = useRouter();
  const [items, setItems] = useState<IncorrectQuestionDTO[]>([]);

  async function refresh() {
    try {
      const res = await mobileExamApi.listIncorrectQuestions();
      setItems(res.items);
    } catch {
      setItems([]);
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
            <Text style={styles.title}>Mistake Bank</Text>
            <Text style={styles.sub}>Incorrect questions queued for revision</Text>
          </View>
        </View>

        {items.length === 0 ? (
          <Text style={styles.empty}>No wrong answers logged yet.</Text>
        ) : (
          items.map((item) => (
            <View key={item.id} style={styles.card}>
              <Text style={styles.meta}>
                {item.sourceType} • Missed {item.timesMissed}x •{' '}
                {item.mastered ? 'Mastered' : 'Needs Revision'}
              </Text>
              <StudentText text={item.question.stemMarkdown} style={styles.stem} />
              <StudentText
                text={`Answer Key: ${item.question.correctAnswerKey}`}
                style={styles.key}
                inline
              />
              <Pressable
                onPress={async () => {
                  await mobileExamApi.updateIncorrectQuestion(item.id, {
                    mastered: !item.mastered,
                  });
                  await refresh();
                }}
                style={styles.masterBtn}
              >
                <Text style={styles.masterText}>
                  {item.mastered ? 'Reopen' : 'Mark Mastered'}
                </Text>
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
  meta: { color: BRAND_COLORS.electricBlue, fontSize: 11, fontWeight: '700' },
  stem: { color: '#FFF', fontSize: 14 },
  key: { color: '#6EE7B7', fontSize: 12, fontWeight: '700' },
  masterBtn: { alignSelf: 'flex-start', paddingVertical: 7, paddingHorizontal: 12, borderRadius: 8, backgroundColor: '#059669' },
  masterText: { color: '#FFF', fontSize: 12, fontWeight: '700' },
});
