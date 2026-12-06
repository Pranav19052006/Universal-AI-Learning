import { BRAND_IDENTITY, UserRole } from '@universal-ai-learning/shared';
import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { BrandLogoPlaceholder } from './components/BrandLogoPlaceholder';
import { ProtectedRoute } from './components/ProtectedRoute';
import { DashboardPage } from './pages/DashboardPage';
import { LandingPage } from './pages/LandingPage';

const FeaturesPage = lazy(() =>
  import('./pages/PublicPages').then((m) => ({ default: m.FeaturesPage })),
);
const LearningPage = lazy(() =>
  import('./pages/PublicPages').then((m) => ({ default: m.LearningPage })),
);
const ExaminationsPage = lazy(() =>
  import('./pages/PublicPages').then((m) => ({ default: m.ExaminationsPage })),
);
const ProfessionalLearningPage = lazy(() =>
  import('./pages/PublicPages').then((m) => ({
    default: m.ProfessionalLearningPage,
  })),
);
const AboutPage = lazy(() =>
  import('./pages/PublicPages').then((m) => ({ default: m.AboutPage })),
);
const PrivacyPolicyPage = lazy(() =>
  import('./pages/PublicPages').then((m) => ({ default: m.PrivacyPolicyPage })),
);
const TermsPage = lazy(() =>
  import('./pages/PublicPages').then((m) => ({ default: m.TermsPage })),
);
const OnboardingPage = lazy(() =>
  import('./pages/OnboardingPage').then((m) => ({ default: m.OnboardingPage })),
);
const LoginPage = lazy(() =>
  import('./pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const RegisterPage = lazy(() =>
  import('./pages/auth/RegisterPage').then((m) => ({ default: m.RegisterPage })),
);
const ForgotPasswordPage = lazy(() =>
  import('./pages/auth/ForgotPasswordPage').then((m) => ({
    default: m.ForgotPasswordPage,
  })),
);
const StudyTrackerPage = lazy(() =>
  import('./pages/StudyTrackerPage').then((m) => ({
    default: m.StudyTrackerPage,
  })),
);
const WeeklyTestPage = lazy(() =>
  import('./pages/WeeklyTestPage').then((m) => ({
    default: m.WeeklyTestPage,
  })),
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);
const LecturesDashboardPage = lazy(() =>
  import('./pages/LecturesDashboardPage').then((m) => ({
    default: m.LecturesDashboardPage,
  })),
);
const StudyPrepDashboardPage = lazy(() =>
  import('./pages/StudyPrepDashboardPage').then((m) => ({
    default: m.StudyPrepDashboardPage,
  })),
);
const StudyProgressPage = lazy(() =>
  import('./pages/StudyProgressPage').then((m) => ({
    default: m.StudyProgressPage,
  })),
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({
    default: m.SettingsPage,
  })),
);
const ResourcesPage = lazy(() =>
  import('./pages/ResourcesPage').then((m) => ({ default: m.ResourcesPage })),
);
const ResourceDetailPage = lazy(() =>
  import('./pages/ResourceDetailPage').then((m) => ({
    default: m.ResourceDetailPage,
  })),
);
const IntegrationsPage = lazy(() =>
  import('./pages/IntegrationsPage').then((m) => ({
    default: m.IntegrationsPage,
  })),
);
const PWBatchesPage = lazy(() =>
  import('./pages/PWBatchesPage').then((m) => ({
    default: m.PWBatchesPage,
  })),
);
const AIHubPage = lazy(() =>
  import('./pages/ai/AIHubPage').then((m) => ({ default: m.AIHubPage })),
);
const AITutorPage = lazy(() =>
  import('./pages/ai/AITutorPage').then((m) => ({ default: m.AITutorPage })),
);
const AINotesPage = lazy(() =>
  import('./pages/ai/AINotesPage').then((m) => ({ default: m.AINotesPage })),
);
const AIMindMapsPage = lazy(() =>
  import('./pages/ai/AIMindMapsPage').then((m) => ({ default: m.AIMindMapsPage })),
);
const AIFlashcardsPage = lazy(() =>
  import('./pages/ai/AIFlashcardsPage').then((m) => ({ default: m.AIFlashcardsPage })),
);
const AIQuizzesPage = lazy(() =>
  import('./pages/ai/AIQuizzesPage').then((m) => ({ default: m.AIQuizzesPage })),
);
const AIDocumentChatPage = lazy(() =>
  import('./pages/ai/AIDocumentChatPage').then((m) => ({
    default: m.AIDocumentChatPage,
  })),
);
const AIRevisionPage = lazy(() =>
  import('./pages/ai/AIRevisionPage').then((m) => ({ default: m.AIRevisionPage })),
);
const AISavedPage = lazy(() =>
  import('./pages/ai/AISavedPage').then((m) => ({ default: m.AISavedPage })),
);
const ExamDashboardPage = lazy(() =>
  import('./pages/exams/ExamDashboardPage').then((m) => ({
    default: m.ExamDashboardPage,
  })),
);
const QuestionBankPage = lazy(() =>
  import('./pages/exams/QuestionBankPage').then((m) => ({
    default: m.QuestionBankPage,
  })),
);
const QuestionGeneratorPage = lazy(() =>
  import('./pages/exams/QuestionGeneratorPage').then((m) => ({
    default: m.QuestionGeneratorPage,
  })),
);
const DppDashboardPage = lazy(() =>
  import('./pages/exams/DppDashboardPage').then((m) => ({
    default: m.DppDashboardPage,
  })),
);
const MockTestsPage = lazy(() =>
  import('./pages/exams/MockTestsPage').then((m) => ({
    default: m.MockTestsPage,
  })),
);
const TestAttemptPage = lazy(() =>
  import('./pages/exams/TestAttemptPage').then((m) => ({
    default: m.TestAttemptPage,
  })),
);
const TestResultPage = lazy(() =>
  import('./pages/exams/TestResultPage').then((m) => ({
    default: m.TestResultPage,
  })),
);
const BookmarksPage = lazy(() =>
  import('./pages/exams/BookmarksPage').then((m) => ({
    default: m.BookmarksPage,
  })),
);
const IncorrectQuestionsPage = lazy(() =>
  import('./pages/exams/IncorrectQuestionsPage').then((m) => ({
    default: m.IncorrectQuestionsPage,
  })),
);
const PerformanceAnalyticsPage = lazy(() =>
  import('./pages/exams/PerformanceAnalyticsPage').then((m) => ({
    default: m.PerformanceAnalyticsPage,
  })),
);
const PlannerDashboardPage = lazy(() =>
  import('./pages/planner/PlannerDashboardPage').then((m) => ({
    default: m.PlannerDashboardPage,
  })),
);
const PlannerGoalsPage = lazy(() =>
  import('./pages/planner/PlannerGoalsPage').then((m) => ({
    default: m.PlannerGoalsPage,
  })),
);
const PlannerScheduleCalendarPage = lazy(() =>
  import('./pages/planner/PlannerScheduleCalendarPage').then((m) => ({
    default: m.PlannerScheduleCalendarPage,
  })),
);
const PlannerSyllabusPage = lazy(() =>
  import('./pages/planner/PlannerSyllabusPage').then((m) => ({
    default: m.PlannerSyllabusPage,
  })),
);
const PlannerRevisionCentrePage = lazy(() =>
  import('./pages/planner/PlannerRevisionCentrePage').then((m) => ({
    default: m.PlannerRevisionCentrePage,
  })),
);
const PlannerWeakTopicsPage = lazy(() =>
  import('./pages/planner/PlannerWeakTopicsPage').then((m) => ({
    default: m.PlannerWeakTopicsPage,
  })),
);
const PlannerCountdownPage = lazy(() =>
  import('./pages/planner/PlannerCountdownPage').then((m) => ({
    default: m.PlannerCountdownPage,
  })),
);
const PlannerAnalyticsPage = lazy(() =>
  import('./pages/planner/PlannerAnalyticsPage').then((m) => ({
    default: m.PlannerAnalyticsPage,
  })),
);
const NotificationCentrePage = lazy(() =>
  import('./pages/notifications/NotificationCentrePage').then((m) => ({
    default: m.NotificationCentrePage,
  })),
);
const NotificationPreferencesPage = lazy(() =>
  import('./pages/notifications/NotificationPreferencesPage').then((m) => ({
    default: m.NotificationPreferencesPage,
  })),
);
const ReminderSettingsPage = lazy(() =>
  import('./pages/notifications/ReminderSettingsPage').then((m) => ({
    default: m.ReminderSettingsPage,
  })),
);
const MotivationDashboardPage = lazy(() =>
  import('./pages/motivation/MotivationDashboardPage').then((m) => ({
    default: m.MotivationDashboardPage,
  })),
);
const AchievementsPage = lazy(() =>
  import('./pages/motivation/AchievementsPage').then((m) => ({
    default: m.AchievementsPage,
  })),
);
const StreaksDashboardPage = lazy(() =>
  import('./pages/motivation/StreaksDashboardPage').then((m) => ({
    default: m.StreaksDashboardPage,
  })),
);
const SupportCentrePage = lazy(() =>
  import('./pages/support/SupportCentrePage').then((m) => ({
    default: m.SupportCentrePage,
  })),
);
const MySupportTicketsPage = lazy(() =>
  import('./pages/support/MySupportTicketsPage').then((m) => ({
    default: m.MySupportTicketsPage,
  })),
);
const AdminDashboardPage = lazy(() =>
  import('./pages/admin/AdminDashboardPage').then((m) => ({
    default: m.AdminDashboardPage,
  })),
);
const AdminStudentsPage = lazy(() =>
  import('./pages/admin/AdminStudentsPage').then((m) => ({
    default: m.AdminStudentsPage,
  })),
);
const AdminContentPage = lazy(() =>
  import('./pages/admin/AdminContentPage').then((m) => ({
    default: m.AdminContentPage,
  })),
);
const AdminQuestionVerificationPage = lazy(() =>
  import('./pages/admin/AdminQuestionVerificationPage').then((m) => ({
    default: m.AdminQuestionVerificationPage,
  })),
);
const AdminAnnouncementsPage = lazy(() =>
  import('./pages/admin/AdminAnnouncementsPage').then((m) => ({
    default: m.AdminAnnouncementsPage,
  })),
);
const AdminNotificationsPage = lazy(() =>
  import('./pages/admin/AdminNotificationsPage').then((m) => ({
    default: m.AdminNotificationsPage,
  })),
);
const AdminMonitoringPage = lazy(() =>
  import('./pages/admin/AdminMonitoringPage').then((m) => ({
    default: m.AdminMonitoringPage,
  })),
);
const AdminSupportPage = lazy(() =>
  import('./pages/admin/AdminSupportPage').then((m) => ({
    default: m.AdminSupportPage,
  })),
);
const AdminAISettingsPage = lazy(() =>
  import('./pages/admin/AdminAISettingsPage').then((m) => ({
    default: m.AdminAISettingsPage,
  })),
);

function RouteLoadingFallback() {
  return (
    <div className="min-h-screen bg-[#00205C] flex flex-col items-center justify-center gap-3 px-4 text-center">
      <BrandLogoPlaceholder size="lg" />
      <div className="text-lg font-extrabold tracking-wide text-[#FDFDFD]">
        {BRAND_IDENTITY.brandMarkTitle}
      </div>
      <div className="text-xs font-medium tracking-wide text-[#C7DCFF]">
        {BRAND_IDENTITY.poweredByProduct}
      </div>
      <div className="mt-1 text-xs text-[#C7DCFF]/80">Loading workspace...</div>
    </div>
  );
}

export function App() {
  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/overview" element={<LandingPage />} />
        <Route path="/features" element={<FeaturesPage />} />
        <Route path="/learning" element={<LearningPage />} />
        <Route path="/examinations" element={<ExaminationsPage />} />
        <Route
          path="/professional-learning"
          element={<ProfessionalLearningPage />}
        />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
        <Route path="/terms" element={<TermsPage />} />

        <Route
          path="/onboarding"
          element={
            <ProtectedRoute>
              <OnboardingPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/lectures"
          element={
            <ProtectedRoute>
              <LecturesDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/study-prep"
          element={
            <ProtectedRoute>
              <StudyPrepDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/progress"
          element={
            <ProtectedRoute>
              <StudyProgressPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <SettingsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/study-tracker"
          element={
            <ProtectedRoute>
              <StudyTrackerPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/weekly-test"
          element={
            <ProtectedRoute>
              <WeeklyTestPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/resources"
          element={
            <ProtectedRoute>
              <ResourcesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/library"
          element={
            <ProtectedRoute>
              <ResourcesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/integrations"
          element={
            <ProtectedRoute>
              <IntegrationsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/integrations/pw"
          element={
            <ProtectedRoute>
              <PWBatchesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/resources/:id"
          element={
            <ProtectedRoute>
              <ResourceDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/ai"
          element={
            <ProtectedRoute>
              <AIHubPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/ai/tutor"
          element={
            <ProtectedRoute>
              <AITutorPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/ai/notes"
          element={
            <ProtectedRoute>
              <AINotesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/ai/mind-maps"
          element={
            <ProtectedRoute>
              <AIMindMapsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/ai/flashcards"
          element={
            <ProtectedRoute>
              <AIFlashcardsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/ai/quizzes"
          element={
            <ProtectedRoute>
              <AIQuizzesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/ai/document-chat"
          element={
            <ProtectedRoute>
              <AIDocumentChatPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/ai/revision"
          element={
            <ProtectedRoute>
              <AIRevisionPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/ai/saved"
          element={
            <ProtectedRoute>
              <AISavedPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/exams"
          element={
            <ProtectedRoute>
              <ExamDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/exams/generate"
          element={
            <ProtectedRoute>
              <QuestionGeneratorPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/exams/questions"
          element={
            <ProtectedRoute>
              <QuestionBankPage pyqMode={false} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/exams/pyqs"
          element={
            <ProtectedRoute>
              <QuestionBankPage pyqMode={true} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/exams/dpp"
          element={
            <ProtectedRoute>
              <DppDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/exams/mock-tests"
          element={
            <ProtectedRoute>
              <MockTestsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/exams/attempts/:id"
          element={
            <ProtectedRoute>
              <TestAttemptPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/exams/attempts/:id/result"
          element={
            <ProtectedRoute>
              <TestResultPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/exams/bookmarks"
          element={
            <ProtectedRoute>
              <BookmarksPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/exams/incorrect"
          element={
            <ProtectedRoute>
              <IncorrectQuestionsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/exams/analytics"
          element={
            <ProtectedRoute>
              <PerformanceAnalyticsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/planner"
          element={
            <ProtectedRoute>
              <PlannerDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/planner/schedule"
          element={
            <ProtectedRoute>
              <PlannerScheduleCalendarPage viewMode="DAILY" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/planner/weekly"
          element={
            <ProtectedRoute>
              <PlannerScheduleCalendarPage viewMode="WEEKLY" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/planner/monthly"
          element={
            <ProtectedRoute>
              <PlannerScheduleCalendarPage viewMode="MONTHLY" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/planner/goals"
          element={
            <ProtectedRoute>
              <PlannerGoalsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/planner/syllabus"
          element={
            <ProtectedRoute>
              <PlannerSyllabusPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/planner/revisions"
          element={
            <ProtectedRoute>
              <PlannerRevisionCentrePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/planner/weak-topics"
          element={
            <ProtectedRoute>
              <PlannerWeakTopicsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/planner/countdown"
          element={
            <ProtectedRoute>
              <PlannerCountdownPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/planner/analytics"
          element={
            <ProtectedRoute>
              <PlannerAnalyticsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/notifications"
          element={
            <ProtectedRoute>
              <NotificationCentrePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/notifications/preferences"
          element={
            <ProtectedRoute>
              <NotificationPreferencesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/notifications/reminders"
          element={
            <ProtectedRoute>
              <ReminderSettingsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/motivation"
          element={
            <ProtectedRoute>
              <MotivationDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/motivation/achievements"
          element={
            <ProtectedRoute>
              <AchievementsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/motivation/streaks"
          element={
            <ProtectedRoute>
              <StreaksDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/support"
          element={
            <ProtectedRoute>
              <SupportCentrePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/support/tickets"
          element={
            <ProtectedRoute>
              <MySupportTicketsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={[UserRole.ADMIN, UserRole.SUPER_ADMIN]}>
              <AdminDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/students"
          element={
            <ProtectedRoute allowedRoles={[UserRole.ADMIN, UserRole.SUPER_ADMIN]}>
              <AdminStudentsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/content"
          element={
            <ProtectedRoute allowedRoles={[UserRole.ADMIN, UserRole.SUPER_ADMIN]}>
              <AdminContentPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/questions"
          element={
            <ProtectedRoute allowedRoles={[UserRole.ADMIN, UserRole.SUPER_ADMIN]}>
              <AdminQuestionVerificationPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/announcements"
          element={
            <ProtectedRoute allowedRoles={[UserRole.ADMIN, UserRole.SUPER_ADMIN]}>
              <AdminAnnouncementsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/notifications"
          element={
            <ProtectedRoute allowedRoles={[UserRole.ADMIN, UserRole.SUPER_ADMIN]}>
              <AdminNotificationsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/monitoring"
          element={
            <ProtectedRoute allowedRoles={[UserRole.ADMIN, UserRole.SUPER_ADMIN]}>
              <AdminMonitoringPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/support"
          element={
            <ProtectedRoute allowedRoles={[UserRole.ADMIN, UserRole.SUPER_ADMIN]}>
              <AdminSupportPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/ai-settings"
          element={
            <ProtectedRoute allowedRoles={[UserRole.ADMIN, UserRole.SUPER_ADMIN]}>
              <AdminAISettingsPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
