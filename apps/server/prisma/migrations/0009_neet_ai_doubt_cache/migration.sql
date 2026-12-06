-- Additive migration for NEET AI Doubt Tutor caching & message source/uncertainty tracking
ALTER TABLE `ai_messages`
  ADD COLUMN `source_kind` VARCHAR(24) NULL,
  ADD COLUMN `is_uncertain` BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE `ai_doubt_cache` (
  `id` VARCHAR(36) NOT NULL,
  `cache_key` VARCHAR(64) NOT NULL,
  `normalized_question` TEXT NOT NULL,
  `subject_tag` VARCHAR(48) NULL,
  `question_type_tag` VARCHAR(48) NULL,
  `language` VARCHAR(40) NOT NULL DEFAULT 'English',
  `response_content` LONGTEXT NOT NULL,
  `citations_json` JSON NULL,
  `source_provider` VARCHAR(24) NOT NULL DEFAULT 'gemini',
  `model_used` VARCHAR(80) NOT NULL,
  `is_uncertain` BOOLEAN NOT NULL DEFAULT false,
  `hit_count` INTEGER NOT NULL DEFAULT 0,
  `last_hit_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,

  UNIQUE INDEX `ai_doubt_cache_cache_key_key`(`cache_key`),
  INDEX `ai_doubt_cache_subject_tag_language_idx`(`subject_tag`, `language`),
  INDEX `ai_doubt_cache_last_hit_at_idx`(`last_hit_at`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
