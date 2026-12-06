-- AlterTable
ALTER TABLE `learning_resources`
    MODIFY COLUMN `resource_type` ENUM('PDF', 'DOCX', 'PPTX', 'TXT', 'IMAGE', 'AUDIO', 'VIDEO', 'PERSONAL_NOTE', 'YOUTUBE_LINK', 'WEBSITE_LINK', 'BOOK_REFERENCE', 'NOTES', 'MINDMAP', 'FLASHCARD_DECK', 'CURATED') NOT NULL;

-- AlterTable
ALTER TABLE `resource_transcripts`
    ADD COLUMN `media_checksum_sha256` VARCHAR(64) NULL,
    ADD COLUMN `stt_provider` VARCHAR(32) NULL,
    ADD COLUMN `duration_seconds` INTEGER NULL,
    ADD COLUMN `uncertain_terms_json` JSON NULL,
    ADD COLUMN `transcription_warnings_json` JSON NULL;

-- CreateTable
CREATE TABLE `lecture_transcript_cache` (
    `id` VARCHAR(36) NOT NULL,
    `cache_key` VARCHAR(64) NOT NULL,
    `source_kind` VARCHAR(32) NOT NULL,
    `normalized_source` VARCHAR(500) NOT NULL,
    `language` VARCHAR(24) NOT NULL DEFAULT 'auto',
    `stt_provider` VARCHAR(32) NULL,
    `duration_seconds` INTEGER NULL,
    `transcript_text` LONGTEXT NOT NULL,
    `segments_json` JSON NOT NULL,
    `uncertain_terms_json` JSON NULL,
    `transcription_warnings_json` JSON NULL,
    `word_count` INTEGER NOT NULL DEFAULT 0,
    `hit_count` INTEGER NOT NULL DEFAULT 0,
    `last_hit_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `lecture_transcript_cache_cache_key_key`(`cache_key`),
    INDEX `lecture_transcript_cache_normalized_source_language_idx`(`normalized_source`(191), `language`),
    INDEX `lecture_transcript_cache_last_hit_at_idx`(`last_hit_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `lecture_study_pack_cache` (
    `id` VARCHAR(36) NOT NULL,
    `cache_key` VARCHAR(64) NOT NULL,
    `transcript_hash` VARCHAR(64) NOT NULL,
    `output_key` VARCHAR(40) NOT NULL,
    `note_format` VARCHAR(40) NULL,
    `language` VARCHAR(40) NOT NULL DEFAULT 'English',
    `model_used` VARCHAR(80) NOT NULL,
    `payload_json` JSON NOT NULL,
    `hit_count` INTEGER NOT NULL DEFAULT 0,
    `last_hit_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `lecture_study_pack_cache_cache_key_key`(`cache_key`),
    INDEX `lecture_study_pack_cache_transcript_hash_output_key_idx`(`transcript_hash`, `output_key`),
    INDEX `lecture_study_pack_cache_last_hit_at_idx`(`last_hit_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
