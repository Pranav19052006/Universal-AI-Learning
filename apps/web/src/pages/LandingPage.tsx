import { useCallback, useState } from 'react';
import { Footer } from '../components/Footer';
import { Navbar } from '../components/Navbar';
import { SplashOverlay } from '../components/SplashOverlay';
import { AboutAndContactSection } from '../components/landing/AboutAndContactSection';
import { AiFeaturesSection } from '../components/landing/AiFeaturesSection';
import { ExaminationCentreSection } from '../components/landing/ExaminationCentreSection';
import { FaqSection } from '../components/landing/FaqSection';
import { HeroSection } from '../components/landing/HeroSection';
import { HowItWorksSection } from '../components/landing/HowItWorksSection';
import { LearnerCategoriesSection } from '../components/landing/LearnerCategoriesSection';
import { ProfessionalLearningSection } from '../components/landing/ProfessionalLearningSection';
import { WhyChooseUsSection } from '../components/landing/WhyChooseUsSection';
import { usePageMeta } from '../hooks/usePageMeta';

const SPLASH_SEEN_KEY = 'ual_splash_seen';

export function LandingPage() {
  usePageMeta(
    'Home — Powered by VIDYA × VIGYAN',
    'One Platform. Every Learner. Unlimited Possibilities. AI-powered learning and examination preparation for school, college, competitive exams, and professionals.',
  );

  const [showSplash, setShowSplash] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(SPLASH_SEEN_KEY) !== '1';
    } catch {
      return false;
    }
  });

  const handleCompleteSplash = useCallback(() => {
    try {
      sessionStorage.setItem(SPLASH_SEEN_KEY, '1');
    } catch {
      // ignore storage failure
    }
    setShowSplash(false);
  }, []);

  const handleReplaySplash = useCallback(() => {
    setShowSplash(true);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#071B45]">
      {showSplash && <SplashOverlay onComplete={handleCompleteSplash} />}
      <Navbar />
      <main className="flex-1">
        <HeroSection />
        <LearnerCategoriesSection />
        <AiFeaturesSection />
        <ExaminationCentreSection />
        <ProfessionalLearningSection />
        <HowItWorksSection />
        <WhyChooseUsSection />
        <FaqSection />
        <AboutAndContactSection />
      </main>
      <Footer onReplaySplash={handleReplaySplash} />
    </div>
  );
}
