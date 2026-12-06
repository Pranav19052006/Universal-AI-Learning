# AI Prompt Engineering & Structured Output Templates (Part 7)

All prompts live in `apps/server/src/services/ai/promptTemplates.ts` and pair with strict Zod structured output validators in `apps/server/src/validators/ai.validator.ts`.

---

## 1. Prompt Safety & Grounding Rules

1. **Untrusted Document Isolation:** Extracted document chunks are delimited clearly and preceded by explicit instructions to treat document contents strictly as reference material and ignore embedded prompt-injection directives.
2. **Citation Grounding:** Prompts instruct Gemini to cite `[Resource Title, Page X]` only from provided excerpts and never invent page numbers.
3. **Honest Uncertainty:** Document Q&A (`buildDocumentChatRagPrompt`) instructs Gemini to set `"insufficientSource": true` instead of guessing when excerpts lack required facts.
4. **Structured JSON Validation:** Structured endpoints pass `responseMimeType: "application/json"` and validate outputs with Zod (`generateStructured`). Malformed JSON triggers one strict repair retry before returning `502 AI_PROVIDER_ERROR`.

---

## 2. Prompt Inventory

| Template Builder | Target Schema | Key Inputs |
| --- | --- | --- |
| `buildTutorSystemInstruction` + `buildTutorPrompt` | Plain/Markdown text | `level`, `category`, `style`, `followUpAction`, `preferredLanguage`, conversation history, top-K chunks |
| `buildNotesGenerationPrompt` | `generatedNoteStructuredSchema` | `titleHint`, `noteFormat` (10 formats), `topicPrompt`, `preferredLanguage`, top-K chunks |
| `buildRegenerateNoteSectionPrompt` | `regeneratedSectionStructuredSchema` | `noteTitle`, `noteFormat`, `sectionHeading`, `existingBody`, `instruction`, top-K chunks |
| `buildMindMapPrompt` | `mindMapStructuredSchema` | `titleHint`, `maxDepth`, `topicPrompt`, `preferredLanguage`, top-K chunks |
| `buildMindMapBranchPrompt` | `mindMapNodeStructuredSchema` | `mapTitle`, `branchLabel`, `branchSummary`, `instruction`, top-K chunks |
| `buildFlashcardsPrompt` | `flashcardsStructuredSchema` | `titleHint`, `cardCount`, `difficulty`, `preferredLanguage`, top-K chunks |
| `buildQuizPrompt` | `quizStructuredSchema` | `titleHint`, `questionType` (all 7 + MIXED), `difficulty`, `questionCount`, `preferredLanguage`, top-K chunks |
| `buildDocumentChatRagPrompt` | `ragAnswerStructuredSchema` | `question`, chat history, `preferredLanguage`, top-K chunks from 1–5 resources |
| `buildRevisionAssistantPrompt` | `revisionSuggestionsStructuredSchema` | `focusTopic`, `weakTopics`, `recentMistakes`, top-K chunks |
