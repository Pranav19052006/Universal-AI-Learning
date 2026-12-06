import { aiApi } from '../../lib/aiApi';
import { exportApi } from '../../lib/exportApi';

export const notesApi = {
  getAiStatus: aiApi.getStatus,
  updateAiPreferences: aiApi.updatePreferences,
  getUsageDashboard: aiApi.getUsageDashboard,
  testAiProvider: aiApi.testProvider,

  // AI Doubt Tutor
  askTutor: aiApi.askTutor,
  listConversations: aiApi.listConversations,
  getConversation: aiApi.getConversation,
  toggleSaveConversation: aiApi.toggleSaveConversation,
  deleteConversation: aiApi.deleteConversation,
  bookmarkMessage: aiApi.bookmarkMessage,

  // Notes, Mind Maps, Flashcards, Document RAG
  generateNote: aiApi.generateNote,
  listNotes: aiApi.listNotes,
  getNote: aiApi.getNote,
  updateNote: aiApi.updateNote,
  regenerateNoteSection: aiApi.regenerateNoteSection,
  deleteNote: aiApi.deleteNote,

  generateMindMap: aiApi.generateMindMap,
  listMindMaps: aiApi.listMindMaps,
  regenerateMindMapBranch: aiApi.regenerateMindMapBranch,
  deleteMindMap: aiApi.deleteMindMap,

  generateFlashcards: aiApi.generateFlashcards,
  listFlashcardDecks: aiApi.listFlashcardDecks,
  updateFlashcardMastery: aiApi.updateFlashcardMastery,
  deleteFlashcardDeck: aiApi.deleteFlashcardDeck,

  askDocumentChat: aiApi.askDocumentChat,

  // Binary PDF / PPTX / DOCX Exports
  previewExport: exportApi.preview,
  listExportHistory: exportApi.listHistory,
  generateAndDownloadExport: exportApi.generateAndDownload,
  redownloadExport: exportApi.redownload,
};
