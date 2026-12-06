import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from './AuthContext';

export type UILanguage = 'en' | 'hi';

const TRANSLATIONS = {
  en: {
    brandName: 'UNIVERSAL AI LEARNING',
    poweredBy: 'Powered by VIDYA × VIGYAN',
    tagline: 'Think. Build. Innovate. A Step Towards Viksit Bharat.',
    welcome: 'Welcome',
    searchPlaceholder: 'Search lectures, notes, PYQs, or ask AI...',
    langToggle: 'हिन्दी',
    notifications: 'Notifications',
    navHome: 'Home',
    navLecture: 'Lecture',
    navNotesPrep: 'Notes & Exam Preparation',
    navTutor: 'AI Doubt Tutor',
    navTests: 'My Tests',
    navPlanner: 'Revision Planner',
    navProgress: 'My Progress',
    navProfile: 'Profile',
    navSettings: 'Settings',
    menuProfile: 'My Profile',
    menuSettings: 'Settings & AI Providers',
    menuLibrary: 'Resource Library',
    menuTracker: 'Study Tracker',
    menuSupport: 'Help & Support',
    examCountdownTitle: 'Target Exam Countdown',
    daysRemaining: 'Days Remaining',
    configureExam: 'Configure Exam',
    dailyMotivationTitle: 'Daily AI Motivation',
    refreshQuote: 'Refresh',
    saveQuote: 'Save Quote',
    savedQuote: 'Saved',
    sectionLecture: 'Lecture',
    continueLearning: 'Continue Learning',
    openLectureDashboard: 'Open Classroom',
    sectionNotesPrep: 'Notes & Exam Preparation',
    openNotesPrepDashboard: 'Open Hub',
    studyAnalytics: 'Study Analytics',
    openFullAnalytics: 'View Detailed Analytics',
    noSearchMatches: 'No matching tools or library items found.',
  },
  hi: {
    brandName: 'UNIVERSAL AI LEARNING',
    poweredBy: 'VIDYA × VIGYAN द्वारा संचालित',
    tagline: 'Think. Build. Innovate. विकसित भारत की ओर एक कदम।',
    welcome: 'स्वागत है',
    searchPlaceholder: 'लेक्चर, नोट्स, PYQ खोजें या AI से पूछें...',
    langToggle: 'English',
    notifications: 'सूचनाएं',
    navHome: 'होम (Home)',
    navLecture: 'लेक्चर (Lecture)',
    navNotesPrep: 'नोट्स व परीक्षा तैयारी',
    navTutor: 'AI डाउट ट्यूटर',
    navTests: 'मेरे टेस्ट (My Tests)',
    navPlanner: 'रिवीजन प्लानर',
    navProgress: 'मेरी प्रगति (Progress)',
    navProfile: 'प्रोफाइल (Profile)',
    navSettings: 'सेटिंग्स (Settings)',
    menuProfile: 'मेरी प्रोफाइल',
    menuSettings: 'सेटिंग्स और AI प्रदाता',
    menuLibrary: 'स्टडी लाइब्रेरी',
    menuTracker: 'स्टडी ट्रैकर',
    menuSupport: 'सहायता केंद्र',
    examCountdownTitle: 'लक्ष्य परीक्षा काउंटडाउन',
    daysRemaining: 'शेष दिन',
    configureExam: 'परीक्षा सेट करें',
    dailyMotivationTitle: 'दैनिक AI प्रेरणा',
    refreshQuote: 'नया विचार',
    saveQuote: 'सहेजें',
    savedQuote: 'सहेजा गया',
    sectionLecture: 'लेक्चर',
    continueLearning: 'पढ़ाई जारी रखें',
    openLectureDashboard: 'लेक्चर क्लासरूम खोलें',
    sectionNotesPrep: 'नोट्स एवं परीक्षा तैयारी',
    openNotesPrepDashboard: 'हब खोलें',
    studyAnalytics: 'अध्ययन विश्लेषण',
    openFullAnalytics: 'विस्तृत विश्लेषण देखें',
    noSearchMatches: 'कोई मिलता-जुलता टूल या सामग्री नहीं मिली।',
  },
} as const;

export type TranslationKey = keyof (typeof TRANSLATIONS)['en'];

interface LanguageContextValue {
  lang: UILanguage;
  setLanguage: (next: UILanguage) => Promise<void>;
  toggleLanguage: () => Promise<void>;
  t: (key: TranslationKey) => string;
}

const STORAGE_KEY = 'ual_ui_lang';

const LanguageContext = createContext<LanguageContextValue | null>(null);

function normalizeLang(raw: string | null | undefined): UILanguage {
  if (!raw) return 'en';
  const v = raw.trim().toLowerCase();
  return v === 'hi' || v === 'hindi' || v === 'हिन्दी' ? 'hi' : 'en';
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const { profile, updateProfile } = useAuth();
  const [lang, setLang] = useState<UILanguage>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'hi' || saved === 'en') return saved;
    } catch {
      // ignore
    }
    return normalizeLang(profile?.preferredLanguage);
  });

  useEffect(() => {
    if (profile?.preferredLanguage) {
      const normalized = normalizeLang(profile.preferredLanguage);
      // Only auto-sync on initial load if no explicit local selection overrides
      try {
        if (!localStorage.getItem(STORAGE_KEY)) {
          setLang(normalized);
        }
      } catch {
        setLang(normalized);
      }
    }
  }, [profile?.preferredLanguage]);

  const setLanguage = useCallback(
    async (next: UILanguage) => {
      setLang(next);
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // ignore
      }
      try {
        await updateProfile({
          preferredLanguage: next === 'hi' ? 'Hindi' : 'English',
        });
      } catch {
        // Keep instant UI toggle even if backend is offline
      }
    },
    [updateProfile],
  );

  const toggleLanguage = useCallback(async () => {
    await setLanguage(lang === 'en' ? 'hi' : 'en');
  }, [lang, setLanguage]);

  const t = useCallback(
    (key: TranslationKey) => TRANSLATIONS[lang][key] ?? TRANSLATIONS.en[key],
    [lang],
  );

  const value = useMemo(
    () => ({ lang, setLanguage, toggleLanguage, t }),
    [lang, setLanguage, toggleLanguage, t],
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return ctx;
}
