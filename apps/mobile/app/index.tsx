import { Redirect } from 'expo-router';
import { useState } from 'react';
import { AnimatedSplash } from '../src/components/AnimatedSplash';
import { useMobileAuth } from '../src/context/AuthContext';

export default function IndexEntryRoute() {
  const { hasSeenSplash, markSplashSeen } = useMobileAuth();
  const [splashDone, setSplashDone] = useState(hasSeenSplash);

  if (!splashDone) {
    return (
      <AnimatedSplash
        onFinish={() => {
          markSplashSeen();
          setSplashDone(true);
        }}
      />
    );
  }

  return <Redirect href="/(app)/(tabs)/home" />;
}
