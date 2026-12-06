import { BRAND_COLORS } from '@universal-ai-learning/shared';
import { Stack } from 'expo-router';

export default function AppGroupLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: BRAND_COLORS.navyPrimary },
      }}
    />
  );
}
