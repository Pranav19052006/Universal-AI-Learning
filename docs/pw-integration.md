# Paid Physics Wallah (PW) Integration — UNIVERSAL AI LEARNING

## Official API Investigation & Compliance Status

- **Official Public API Status:** Physics Wallah (`pw.live`, `physicswallah.live`, `pwskills.com`) does **not** expose an official public REST/OAuth developer API or partner integration portal.
- **Compliance Enforcement (`apps/server/src/services/integrations/pwConnector.ts`):**
  - `CompliancePWConnector` keeps `officialApiAvailable: false` and `directSyncEnabled: false`.
  - Direct API sync endpoints (`POST /api/v1/integrations/pw/sync`) remain disabled (`503 PW_OFFICIAL_API_NOT_AUTHORIZED`).
  - Zero PW passwords, OTPs, cookies, or bearer tokens are requested, accepted, or stored (explicitly rejected by `integrations.validator.ts`).
  - No private endpoints are reverse-engineered and no DRM/paid streams are scraped or downloaded.
- **Working Compliant Architecture:**
  - Verified PW Domain Validation (`pw.live`, `physicswallah.live`, `pwskills.com`, `physicswallah.com`) + SSRF protection.
  - Persistent **My Connected Batches** organiser (`ExternalLearningPlatform`, `ExternalCourse`, `ConnectedBatch`, `BatchSubject`, `BatchChapter`, `BatchLectureLink`, `BatchStudyProgress`, `ImportedLearningMaterial`).
  - Authorised material import (`POST /api/v1/integrations/pw/batches/:batchId/materials`) supporting PW PDF notes, DPP PDFs, DOCX, TXT, permitted transcripts, and personal notes connected directly to existing `LearningResource`, `ResourceProcessingJob`, `ExtractedContent`, and the Part 7 **Gemini AI Learning Engine**.

## Requirements for Future Official PW API Access

To activate automated batch & resource synchronization inside `OfficialPWConnector`:
1. Formal written partner / B2B integration agreement with Physics Wallah.
2. Official OAuth 2.0 partner client credentials (`client_id`, `client_secret`) and student-consented scoped read tokens.
3. Published official partner API base URL, versioned endpoints, and rate-limit SLAs.
4. Explicit content licensing terms permitting metadata and PDF synchronization inside third-party learning tools.
