import { BRAND_COLORS } from '@universal-ai-learning/shared';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider } from '../src/context/AuthContext';

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="light" backgroundColor={BRAND_COLORS.navyPrimary} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: BRAND_COLORS.navyPrimary },
        }}
      />
    </AuthProvider>
  );
}
