import { Ionicons } from '@expo/vector-icons';
import {
  BRAND_COLORS,
  type LearningIntegrationCardDTO,
  type PWConnectorStatusDTO,
} from '@universal-ai-learning/shared';
import { Link, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { mobileApiRequest } from '../../src/lib/apiClient';

export default function MobileIntegrationsScreen() {
  const router = useRouter();
  const [cards, setCards] = useState<LearningIntegrationCardDTO[]>([]);
  const [pwStatus, setPwStatus] = useState<PWConnectorStatusDTO | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      mobileApiRequest<LearningIntegrationCardDTO[]>('/integrations', { method: 'GET' }),
      mobileApiRequest<PWConnectorStatusDTO>('/integrations/pw/connector-status', {
        method: 'GET',
      }),
    ])
      .then(([list, status]) => {
        setCards(list);
        setPwStatus(status);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const pwCard = cards.find((c) => c.code === 'PHYSICS_WALLAH');

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#FFF" />
        </Pressable>
        <View style={styles.flex}>
          <Text style={styles.title}>Learning Integrations</Text>
          <Text style={styles.subtitle}>Physics Wallah &amp; External Platforms</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {loading ? (
          <ActivityIndicator color={BRAND_COLORS.orangeAccent} />
        ) : (
          <>
            {/* Orange-Blue Physics Wallah Card */}
            <View style={styles.pwCard}>
              <View style={styles.rowBetween}>
                <View style={styles.pwIcon}>
                  <Text style={styles.pwLogo}>PW</Text>
                </View>
                <View style={styles.flex}>
                  <Text style={styles.cardTitle}>Physics Wallah (PW)</Text>
                  <Text style={styles.pwTag}>
                    {pwCard?.connectedBatchesCount ?? 0} Batch(es) Connected
                  </Text>
                </View>
              </View>

              <Text style={styles.body}>
                Organise purchased PW batches, subjects, chapters, lecture links, DPP
                library &amp; import authorised PDFs/personal notes into Gemini AI.
              </Text>

              <View style={styles.noticeBox}>
                <Text style={styles.noticeTitle}>
                  Official PW API Sync Disabled (Compliant Fallback Active)
                </Text>
                <Text style={styles.noticeText}>
                  No PW passwords, OTPs, cookies, or tokens are collected. Direct sync
                  awaits official partner authorization.
                </Text>
              </View>

              <View style={styles.btnRow}>
                <Link href="/(app)/pw-batches" asChild>
                  <Pressable style={styles.orangeBtn}>
                    <Text style={styles.btnText}>Connect Physics Wallah</Text>
                  </Pressable>
                </Link>
                <Pressable
                  onPress={() => void Linking.openURL('https://www.pw.live')}
                  style={styles.blueBtn}
                >
                  <Text style={styles.btnText}>Open in PW</Text>
                </Pressable>
              </View>
            </View>

            {/* YouTube & Batch URL Importer Card */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>YouTube &amp; Lecture URL Importer</Text>
              <Text style={styles.body}>
                Import YouTube lectures, Shorts, playlists &amp; upload transcript / PDF
                supplements cleanly.
              </Text>
              <Link href="/(app)/import-material" asChild>
                <Pressable style={styles.blueBtn}>
                  <Text style={styles.btnText}>Import Learning Material</Text>
                </Pressable>
              </Link>
            </View>

            {pwStatus ? (
              <View style={styles.card}>
                <Text style={styles.noticeTitle}>
                  Requirements for Official PW API Access
                </Text>
                {pwStatus.requirementsForOfficialAccess.map((req) => (
                  <Text key={req} style={styles.reqItem}>
                    • {req}
                  </Text>
                ))}
              </View>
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
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(249, 115, 22, 0.28)',
  },
  backBtn: { padding: 6 },
  title: { color: '#FFF', fontSize: 18, fontWeight: '700' },
  subtitle: { color: '#FDBA74', fontSize: 11 },
  scroll: { padding: 16, paddingBottom: 40 },
  pwCard: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 18,
    padding: 16,
    borderWidth: 2,
    borderColor: BRAND_COLORS.orangeAccent,
    marginBottom: 14,
  },
  card: {
    backgroundColor: BRAND_COLORS.navySecondary,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.2)',
    marginBottom: 14,
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  pwIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: BRAND_COLORS.orangeAccent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pwLogo: { color: '#FFF', fontWeight: '900', fontSize: 15 },
  cardTitle: { color: '#FFF', fontSize: 17, fontWeight: '800' },
  pwTag: { color: '#FDBA74', fontSize: 12, fontWeight: '600' },
  body: { color: BRAND_COLORS.lightBlue, fontSize: 13, lineHeight: 19, marginBottom: 10 },
  noticeBox: {
    backgroundColor: BRAND_COLORS.navyPrimary,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(249, 115, 22, 0.35)',
    marginBottom: 12,
  },
  noticeTitle: { color: '#FDBA74', fontSize: 12, fontWeight: '700', marginBottom: 4 },
  noticeText: { color: BRAND_COLORS.lightBlue, fontSize: 11, lineHeight: 17 },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  orangeBtn: {
    backgroundColor: BRAND_COLORS.orangeAccent,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  blueBtn: {
    backgroundColor: BRAND_COLORS.electricBlue,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    alignSelf: 'flex-start',
  },
  btnText: { color: '#FFF', fontSize: 12, fontWeight: '700' },
  reqItem: { color: BRAND_COLORS.lightBlue, fontSize: 12, marginTop: 4, lineHeight: 18 },
});
