import { aiApi } from '../../lib/aiApi';
import { engagementApi } from '../../lib/engagementApi';
import { plannerApi } from '../../lib/plannerApi';
import { studyTrackerApi } from '../../lib/studyTrackerApi';

export const progressApi = {
  // Study Tracker & Streaks
  fetchStudyTrackerSnapshot: studyTrackerApi.fetchSnapshot,
  recordStudyActivity: studyTrackerApi.recordActivity,
  recordLectureCompleted: studyTrackerApi.recordLectureCompleted,
  addMistakes: studyTrackerApi.addMistakes,
  toggleMistakeReviewed: studyTrackerApi.toggleMistakeReviewed,
  addSyllabusTopic: studyTrackerApi.addSyllabusTopic,
  toggleSyllabusTopic: studyTrackerApi.toggleSyllabusTopic,
  recordWeeklyTestResult: studyTrackerApi.recordWeeklyTestResult,
  addRevisionItem: studyTrackerApi.addRevisionItem,
  toggleRevisionItem: studyTrackerApi.toggleRevisionItem,

  // Study Planner & Analytics
  saveGoal: plannerApi.saveGoal,
  listGoals: plannerApi.listGoals,
  saveAvailability: plannerApi.saveAvailability,
  getAvailability: plannerApi.getAvailability,
  generatePlan: plannerApi.generatePlan,
  listPlans: plannerApi.listPlans,
  adaptPlan: plannerApi.adaptPlan,
  deletePlan: plannerApi.deletePlan,
  updateTask: plannerApi.updateTask,
  logSession: plannerApi.logSession,
  listSessions: plannerApi.listSessions,
  updateSyllabus: plannerApi.updateSyllabus,
  listSyllabus: plannerApi.listSyllabus,
  createMilestone: plannerApi.createMilestone,
  getCountdown: plannerApi.getCountdown,
  getRevisionCenter: plannerApi.getRevisionCenter,
  scheduleRevision: plannerApi.scheduleRevision,
  rateRevision: plannerApi.rateRevision,
  getWeakTopics: plannerApi.getWeakTopics,
  getComprehensiveAnalytics: plannerApi.getAnalytics,
  askStudyAssistant: plannerApi.askAssistant,

  // AI Revision Plan
  listAiRevisionItems: aiApi.listRevisionItems,
  generateAiRevisionPlan: aiApi.generateRevisionPlan,
  updateAiRevisionStatus: aiApi.updateRevisionStatus,

  // Notifications, Reminders, Motivation & Support
  listNotifications: engagementApi.listNotifications,
  markNotificationAsRead: engagementApi.markAsRead,
  markAllNotificationsAsRead: engagementApi.markAllAsRead,
  getMotivationDashboard: engagementApi.getMotivationDashboard,
  getStreaks: engagementApi.getStreaks,
  streakCheckin: engagementApi.checkinStreak,
  getDailyQuote: engagementApi.getDailyQuote,
  refreshDailyQuote: engagementApi.refreshDailyQuote,
  toggleSaveDailyQuote: engagementApi.toggleSaveDailyQuote,
  listSavedQuotes: engagementApi.listSavedQuotes,
  createSupportTicket: engagementApi.createSupportTicket,
  listSupportTickets: engagementApi.listMySupportTickets,
};
