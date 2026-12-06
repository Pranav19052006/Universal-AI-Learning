-- CreateTable
CREATE TABLE `roles` (
    `id` VARCHAR(36) NOT NULL,
    `code` ENUM('STUDENT', 'EDUCATOR', 'MODERATOR', 'ADMIN', 'SUPER_ADMIN') NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `description` VARCHAR(255) NULL,
    `permissions_json` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `roles_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `users` (
    `id` VARCHAR(36) NOT NULL,
    `email` VARCHAR(255) NULL,
    `country_code` VARCHAR(8) NULL,
    `mobile_number` VARCHAR(32) NULL,
    `password_hash` VARCHAR(255) NULL,
    `role_id` VARCHAR(36) NOT NULL,
    `status` ENUM('PENDING', 'ACTIVE', 'SUSPENDED') NOT NULL DEFAULT 'PENDING',
    `accepted_terms_at` DATETIME(3) NULL,
    `email_verified_at` DATETIME(3) NULL,
    `mobile_verified_at` DATETIME(3) NULL,
    `last_login_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `users_email_key`(`email`),
    UNIQUE INDEX `users_mobile_number_key`(`mobile_number`),
    INDEX `users_role_id_idx`(`role_id`),
    INDEX `users_status_deleted_at_idx`(`status`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_profiles` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `full_name` VARCHAR(120) NOT NULL,
    `avatar_url` VARCHAR(500) NULL,
    `preferred_language` VARCHAR(64) NOT NULL DEFAULT 'English',
    `education_level` VARCHAR(120) NULL,
    `institution` VARCHAR(180) NULL,
    `learning_interests_json` JSON NULL,
    `learner_category` ENUM('SCHOOL', 'COLLEGE', 'COMPETITIVE', 'PROFESSIONAL') NULL,
    `target_exam_id` VARCHAR(36) NULL,
    `target_exam_name` VARCHAR(160) NULL,
    `study_goals` VARCHAR(500) NULL,
    `daily_study_minutes` INTEGER NOT NULL DEFAULT 60,
    `learning_preferences_json` JSON NULL,
    `timezone` VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
    `preferred_locale` VARCHAR(16) NOT NULL DEFAULT 'en-IN',
    `bio` VARCHAR(500) NULL,
    `onboarding_completed` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `user_profiles_user_id_key`(`user_id`),
    INDEX `user_profiles_target_exam_id_idx`(`target_exam_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_sessions` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `family_id` VARCHAR(36) NOT NULL,
    `refresh_token_hash` VARCHAR(128) NOT NULL,
    `platform` ENUM('WEB', 'ANDROID') NOT NULL DEFAULT 'WEB',
    `device_name` VARCHAR(120) NULL,
    `ip_address` VARCHAR(45) NULL,
    `user_agent` VARCHAR(255) NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `revoked_at` DATETIME(3) NULL,
    `replaced_by_session_id` VARCHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `user_sessions_refresh_token_hash_key`(`refresh_token_hash`),
    INDEX `user_sessions_user_id_revoked_at_expires_at_idx`(`user_id`, `revoked_at`, `expires_at`),
    INDEX `user_sessions_family_id_idx`(`family_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `verification_tokens` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `email` VARCHAR(255) NOT NULL,
    `token_hash` VARCHAR(128) NOT NULL,
    `last_sent_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expires_at` DATETIME(3) NOT NULL,
    `consumed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `verification_tokens_token_hash_key`(`token_hash`),
    INDEX `verification_tokens_user_id_consumed_at_idx`(`user_id`, `consumed_at`),
    INDEX `verification_tokens_expires_at_idx`(`expires_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `otp_records` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `mobile_number` VARCHAR(32) NOT NULL,
    `purpose` ENUM('MOBILE_VERIFY', 'PASSWORD_RESET') NOT NULL DEFAULT 'MOBILE_VERIFY',
    `code_hash` VARCHAR(128) NOT NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `max_attempts` INTEGER NOT NULL DEFAULT 5,
    `last_sent_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expires_at` DATETIME(3) NOT NULL,
    `consumed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `otp_records_user_id_purpose_consumed_at_idx`(`user_id`, `purpose`, `consumed_at`),
    INDEX `otp_records_mobile_number_purpose_idx`(`mobile_number`, `purpose`),
    INDEX `otp_records_expires_at_idx`(`expires_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `password_reset_tokens` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `token_hash` VARCHAR(128) NOT NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `consumed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `password_reset_tokens_token_hash_key`(`token_hash`),
    INDEX `password_reset_tokens_user_id_consumed_at_idx`(`user_id`, `consumed_at`),
    INDEX `password_reset_tokens_expires_at_idx`(`expires_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_events` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NULL,
    `action` VARCHAR(80) NOT NULL,
    `resource_type` VARCHAR(64) NOT NULL,
    `resource_id` VARCHAR(64) NULL,
    `status` ENUM('SUCCESS', 'FAILURE') NOT NULL DEFAULT 'SUCCESS',
    `ip_address` VARCHAR(45) NULL,
    `user_agent` VARCHAR(255) NULL,
    `metadata_json` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `audit_events_user_id_created_at_idx`(`user_id`, `created_at`),
    INDEX `audit_events_action_created_at_idx`(`action`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_settings` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `reduced_motion` BOOLEAN NOT NULL DEFAULT false,
    `theme_preference` VARCHAR(32) NOT NULL DEFAULT 'royal_navy',
    `email_notifications` BOOLEAN NOT NULL DEFAULT true,
    `push_notifications` BOOLEAN NOT NULL DEFAULT true,
    `study_reminders` BOOLEAN NOT NULL DEFAULT true,
    `quiet_hours_start` VARCHAR(5) NULL,
    `quiet_hours_end` VARCHAR(5) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `user_settings_user_id_key`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `exams` (
    `id` VARCHAR(36) NOT NULL,
    `code` VARCHAR(64) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `category` ENUM('SCHOOL', 'COLLEGE', 'COMPETITIVE', 'PROFESSIONAL') NOT NULL,
    `conducting_body` VARCHAR(160) NULL,
    `duration_minutes` INTEGER NOT NULL DEFAULT 180,
    `total_marks` DECIMAL(8, 2) NOT NULL DEFAULT 100.00,
    `positive_marks` DECIMAL(6, 2) NOT NULL DEFAULT 4.00,
    `negative_marks` DECIMAL(6, 2) NOT NULL DEFAULT 1.00,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `config_json` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `exams_code_key`(`code`),
    INDEX `exams_category_is_active_idx`(`category`, `is_active`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `subjects` (
    `id` VARCHAR(36) NOT NULL,
    `exam_id` VARCHAR(36) NULL,
    `code` VARCHAR(64) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `description` VARCHAR(255) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `subjects_code_key`(`code`),
    INDEX `subjects_exam_id_sort_order_idx`(`exam_id`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `exam_subjects` (
    `id` VARCHAR(36) NOT NULL,
    `exam_id` VARCHAR(36) NOT NULL,
    `subject_id` VARCHAR(36) NOT NULL,
    `weightage_percent` DECIMAL(5, 2) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `exam_subjects_subject_id_idx`(`subject_id`),
    UNIQUE INDEX `exam_subjects_exam_id_subject_id_key`(`exam_id`, `subject_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `exam_sections` (
    `id` VARCHAR(36) NOT NULL,
    `exam_id` VARCHAR(36) NOT NULL,
    `subject_id` VARCHAR(36) NULL,
    `title` VARCHAR(140) NOT NULL,
    `question_count` INTEGER NOT NULL DEFAULT 10,
    `positive_marks` DECIMAL(6, 2) NOT NULL DEFAULT 4.00,
    `negative_marks` DECIMAL(6, 2) NOT NULL DEFAULT 1.00,
    `allowed_question_types_json` JSON NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `exam_sections_exam_id_sort_order_idx`(`exam_id`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `syllabuses` (
    `id` VARCHAR(36) NOT NULL,
    `exam_id` VARCHAR(36) NOT NULL,
    `subject_id` VARCHAR(36) NOT NULL,
    `version` VARCHAR(32) NOT NULL DEFAULT '1.0',
    `title` VARCHAR(180) NOT NULL,
    `academic_year` VARCHAR(32) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `syllabuses_subject_id_idx`(`subject_id`),
    UNIQUE INDEX `syllabuses_exam_id_subject_id_version_key`(`exam_id`, `subject_id`, `version`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `chapters` (
    `id` VARCHAR(36) NOT NULL,
    `syllabus_id` VARCHAR(36) NOT NULL,
    `code` VARCHAR(64) NOT NULL,
    `title` VARCHAR(180) NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `weightage_percent` DECIMAL(5, 2) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `chapters_syllabus_id_sort_order_idx`(`syllabus_id`, `sort_order`),
    UNIQUE INDEX `chapters_syllabus_id_code_key`(`syllabus_id`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `topics` (
    `id` VARCHAR(36) NOT NULL,
    `chapter_id` VARCHAR(36) NOT NULL,
    `parent_topic_id` VARCHAR(36) NULL,
    `title` VARCHAR(180) NOT NULL,
    `slug` VARCHAR(180) NOT NULL,
    `estimated_minutes` INTEGER NOT NULL DEFAULT 45,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `topics_parent_topic_id_idx`(`parent_topic_id`),
    UNIQUE INDEX `topics_chapter_id_slug_key`(`chapter_id`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `resource_folders` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `parent_folder_id` VARCHAR(36) NULL,
    `name` VARCHAR(120) NOT NULL,
    `color` VARCHAR(24) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `resource_folders_user_id_idx`(`user_id`),
    UNIQUE INDEX `resource_folders_user_id_parent_folder_id_name_key`(`user_id`, `parent_folder_id`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `learning_resources` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NULL,
    `folder_id` VARCHAR(36) NULL,
    `subject_id` VARCHAR(36) NULL,
    `exam_id` VARCHAR(36) NULL,
    `chapter_id` VARCHAR(36) NULL,
    `topic_id` VARCHAR(36) NULL,
    `title` VARCHAR(200) NOT NULL,
    `description` TEXT NULL,
    `resource_type` ENUM('PDF', 'DOCX', 'PPTX', 'TXT', 'IMAGE', 'PERSONAL_NOTE', 'YOUTUBE_LINK', 'WEBSITE_LINK', 'BOOK_REFERENCE', 'NOTES', 'MINDMAP', 'FLASHCARD_DECK', 'CURATED') NOT NULL,
    `visibility` ENUM('PRIVATE', 'PUBLIC_CURATED') NOT NULL DEFAULT 'PRIVATE',
    `external_url` VARCHAR(1000) NULL,
    `source_platform` VARCHAR(80) NULL,
    `source_kind` VARCHAR(40) NULL,
    `storage_object_key` VARCHAR(255) NULL,
    `mime_type` VARCHAR(120) NULL,
    `file_size_bytes` INTEGER NULL,
    `rights_attested` BOOLEAN NOT NULL DEFAULT false,
    `is_bookmarked` BOOLEAN NOT NULL DEFAULT false,
    `processing_status` ENUM('QUEUED', 'PROCESSING', 'INDEXED', 'FAILED') NOT NULL DEFAULT 'QUEUED',
    `metadata_json` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `learning_resources_storage_object_key_key`(`storage_object_key`),
    INDEX `learning_resources_user_id_visibility_deleted_at_idx`(`user_id`, `visibility`, `deleted_at`),
    INDEX `learning_resources_user_id_source_platform_idx`(`user_id`, `source_platform`),
    INDEX `learning_resources_folder_id_idx`(`folder_id`),
    INDEX `learning_resources_subject_id_exam_id_chapter_id_topic_id_idx`(`subject_id`, `exam_id`, `chapter_id`, `topic_id`),
    INDEX `learning_resources_resource_type_processing_status_idx`(`resource_type`, `processing_status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `resource_files` (
    `id` VARCHAR(36) NOT NULL,
    `resource_id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `original_filename` VARCHAR(255) NOT NULL,
    `stored_filename` VARCHAR(255) NOT NULL,
    `storage_path` VARCHAR(500) NOT NULL,
    `mime_type` VARCHAR(120) NOT NULL,
    `size_bytes` INTEGER NOT NULL,
    `checksum_sha256` VARCHAR(64) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `resource_files_stored_filename_key`(`stored_filename`),
    INDEX `resource_files_resource_id_idx`(`resource_id`),
    INDEX `resource_files_user_id_checksum_sha256_idx`(`user_id`, `checksum_sha256`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `extracted_contents` (
    `id` VARCHAR(36) NOT NULL,
    `resource_id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `page_number` INTEGER NOT NULL DEFAULT 1,
    `chunk_index` INTEGER NOT NULL DEFAULT 0,
    `source_method` ENUM('PDF_TEXT', 'DOCX_TEXT', 'PPTX_SLIDE', 'TXT', 'OCR', 'PERSONAL_NOTE', 'TRANSCRIPT', 'METADATA') NOT NULL DEFAULT 'PDF_TEXT',
    `content_text` LONGTEXT NOT NULL,
    `word_count` INTEGER NOT NULL DEFAULT 0,
    `char_count` INTEGER NOT NULL DEFAULT 0,
    `metadata_json` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `extracted_contents_user_id_resource_id_idx`(`user_id`, `resource_id`),
    UNIQUE INDEX `extracted_contents_resource_id_page_number_chunk_index_key`(`resource_id`, `page_number`, `chunk_index`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `resource_processing_jobs` (
    `id` VARCHAR(36) NOT NULL,
    `resource_id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `status` ENUM('QUEUED', 'VALIDATING', 'EXTRACTING', 'OCR_REQUIRED', 'COMPLETED', 'FAILED') NOT NULL DEFAULT 'QUEUED',
    `stage` VARCHAR(64) NOT NULL DEFAULT 'QUEUED',
    `attempt_count` INTEGER NOT NULL DEFAULT 0,
    `ocr_used` BOOLEAN NOT NULL DEFAULT false,
    `error_message` TEXT NULL,
    `started_at` DATETIME(3) NULL,
    `completed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `resource_processing_jobs_resource_id_created_at_idx`(`resource_id`, `created_at`),
    INDEX `resource_processing_jobs_user_id_status_idx`(`user_id`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `resource_sources` (
    `id` VARCHAR(36) NOT NULL,
    `resource_id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `source_url` VARCHAR(1000) NOT NULL,
    `normalized_url` VARCHAR(1000) NOT NULL,
    `platform_code` VARCHAR(64) NOT NULL,
    `platform_name` VARCHAR(120) NOT NULL,
    `domain` VARCHAR(255) NOT NULL,
    `lecture_type` VARCHAR(40) NOT NULL,
    `integration_mode` VARCHAR(40) NOT NULL,
    `video_id` VARCHAR(40) NULL,
    `playlist_id` VARCHAR(64) NULL,
    `channel_name` VARCHAR(160) NULL,
    `thumbnail_url` VARCHAR(500) NULL,
    `access_state` VARCHAR(40) NOT NULL DEFAULT 'PUBLIC',
    `official_api_available` BOOLEAN NOT NULL DEFAULT false,
    `requires_auth` BOOLEAN NOT NULL DEFAULT false,
    `status_note` VARCHAR(500) NULL,
    `metadata_json` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `resource_sources_resource_id_key`(`resource_id`),
    INDEX `resource_sources_user_id_platform_code_idx`(`user_id`, `platform_code`),
    INDEX `resource_sources_video_id_idx`(`video_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `resource_transcripts` (
    `id` VARCHAR(36) NOT NULL,
    `resource_id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `source_method` VARCHAR(40) NOT NULL DEFAULT 'AUTO_CAPTIONS',
    `language` VARCHAR(16) NOT NULL DEFAULT 'en',
    `availability_status` VARCHAR(40) NOT NULL DEFAULT 'UNAVAILABLE',
    `availability_message` VARCHAR(500) NOT NULL,
    `transcript_text` LONGTEXT NULL,
    `segments_json` JSON NULL,
    `word_count` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `resource_transcripts_resource_id_key`(`resource_id`),
    INDEX `resource_transcripts_user_id_availability_status_idx`(`user_id`, `availability_status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `resource_tags` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `name` VARCHAR(60) NOT NULL,
    `slug` VARCHAR(64) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `resource_tags_user_id_idx`(`user_id`),
    UNIQUE INDEX `resource_tags_user_id_slug_key`(`user_id`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `resource_tag_links` (
    `resource_id` VARCHAR(36) NOT NULL,
    `tag_id` VARCHAR(36) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `resource_tag_links_tag_id_idx`(`tag_id`),
    PRIMARY KEY (`resource_id`, `tag_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `document_chunks` (
    `id` VARCHAR(36) NOT NULL,
    `resource_id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `page_number` INTEGER NOT NULL DEFAULT 1,
    `chunk_index` INTEGER NOT NULL DEFAULT 0,
    `content_text` TEXT NOT NULL,
    `token_estimate` INTEGER NOT NULL DEFAULT 0,
    `keywords_json` JSON NULL,
    `embedding_json` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `document_chunks_user_id_resource_id_idx`(`user_id`, `resource_id`),
    UNIQUE INDEX `document_chunks_resource_id_page_number_chunk_index_key`(`resource_id`, `page_number`, `chunk_index`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ai_conversations` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `resource_id` VARCHAR(36) NULL,
    `subject_id` VARCHAR(36) NULL,
    `exam_id` VARCHAR(36) NULL,
    `topic_id` VARCHAR(36) NULL,
    `title` VARCHAR(200) NOT NULL,
    `conversation_kind` ENUM('TUTOR', 'DOCUMENT_CHAT') NOT NULL DEFAULT 'TUTOR',
    `explanation_level` ENUM('BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXAM_FOCUSED') NOT NULL DEFAULT 'INTERMEDIATE',
    `learning_category` ENUM('SCHOOL', 'COLLEGE', 'COMPETITIVE', 'PROFESSIONAL') NOT NULL DEFAULT 'COMPETITIVE',
    `explanation_style` ENUM('SIMPLE', 'EXAM_FOCUSED', 'PRACTICAL', 'COMPARISON', 'STEP_BY_STEP') NOT NULL DEFAULT 'STEP_BY_STEP',
    `preferred_language` VARCHAR(64) NOT NULL DEFAULT 'English',
    `is_saved` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `ai_conversations_user_id_conversation_kind_updated_at_idx`(`user_id`, `conversation_kind`, `updated_at`),
    INDEX `ai_conversations_resource_id_idx`(`resource_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ai_messages` (
    `id` VARCHAR(36) NOT NULL,
    `conversation_id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `role` ENUM('USER', 'ASSISTANT', 'SYSTEM') NOT NULL,
    `content` LONGTEXT NOT NULL,
    `citations_json` JSON NULL,
    `model_used` VARCHAR(80) NULL,
    `input_tokens` INTEGER NOT NULL DEFAULT 0,
    `output_tokens` INTEGER NOT NULL DEFAULT 0,
    `is_bookmarked` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ai_messages_conversation_id_created_at_idx`(`conversation_id`, `created_at`),
    INDEX `ai_messages_user_id_is_bookmarked_idx`(`user_id`, `is_bookmarked`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `generated_notes` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `resource_id` VARCHAR(36) NULL,
    `subject_id` VARCHAR(36) NULL,
    `exam_id` VARCHAR(36) NULL,
    `topic_id` VARCHAR(36) NULL,
    `title` VARCHAR(200) NOT NULL,
    `note_format` ENUM('VERY_SHORT', 'DETAILED', 'CHAPTER_WISE', 'TOPIC_WISE', 'LAST_MINUTE_REVISION', 'IMPORTANT_DEFINITIONS', 'FORMULA_SHEET', 'KEY_CONCEPTS', 'IMPORTANT_DATES_FACTS', 'STEP_BY_STEP') NOT NULL DEFAULT 'DETAILED',
    `source_scope` VARCHAR(120) NULL,
    `content_markdown` LONGTEXT NOT NULL,
    `sections_json` JSON NULL,
    `model_used` VARCHAR(80) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `generated_notes_user_id_updated_at_idx`(`user_id`, `updated_at`),
    INDEX `generated_notes_resource_id_idx`(`resource_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `mind_maps` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `resource_id` VARCHAR(36) NULL,
    `subject_id` VARCHAR(36) NULL,
    `exam_id` VARCHAR(36) NULL,
    `topic_id` VARCHAR(36) NULL,
    `title` VARCHAR(200) NOT NULL,
    `root_node_json` JSON NOT NULL,
    `model_used` VARCHAR(80) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `mind_maps_user_id_updated_at_idx`(`user_id`, `updated_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `flashcard_decks` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `resource_id` VARCHAR(36) NULL,
    `subject_id` VARCHAR(36) NULL,
    `exam_id` VARCHAR(36) NULL,
    `topic_id` VARCHAR(36) NULL,
    `title` VARCHAR(200) NOT NULL,
    `description` VARCHAR(500) NULL,
    `difficulty` ENUM('EASY', 'MEDIUM', 'HARD') NOT NULL DEFAULT 'MEDIUM',
    `card_count` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `flashcard_decks_user_id_updated_at_idx`(`user_id`, `updated_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `flashcards` (
    `id` VARCHAR(36) NOT NULL,
    `deck_id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `front_question` TEXT NOT NULL,
    `back_answer` TEXT NOT NULL,
    `topic_name` VARCHAR(120) NULL,
    `subject_name` VARCHAR(120) NULL,
    `difficulty` ENUM('EASY', 'MEDIUM', 'HARD') NOT NULL DEFAULT 'MEDIUM',
    `explanation` TEXT NULL,
    `source_reference` VARCHAR(255) NULL,
    `mastery_status` ENUM('NEW', 'KNOWN', 'REVISION') NOT NULL DEFAULT 'NEW',
    `ease_factor` DOUBLE NOT NULL DEFAULT 2.5,
    `interval_days` INTEGER NOT NULL DEFAULT 0,
    `repetitions` INTEGER NOT NULL DEFAULT 0,
    `next_review_at` DATETIME(3) NULL,
    `last_reviewed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `flashcards_deck_id_idx`(`deck_id`),
    INDEX `flashcards_user_id_mastery_status_next_review_at_idx`(`user_id`, `mastery_status`, `next_review_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `generated_quizzes` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `resource_id` VARCHAR(36) NULL,
    `subject_id` VARCHAR(36) NULL,
    `exam_id` VARCHAR(36) NULL,
    `topic_id` VARCHAR(36) NULL,
    `title` VARCHAR(200) NOT NULL,
    `question_type` ENUM('MCQ_SINGLE', 'TRUE_FALSE', 'FILL_BLANK', 'SHORT_ANSWER', 'DESCRIPTIVE', 'NUMERICAL', 'CODING', 'ASSERTION_REASON', 'MIXED') NOT NULL DEFAULT 'MCQ_SINGLE',
    `difficulty` ENUM('EASY', 'MEDIUM', 'HARD') NOT NULL DEFAULT 'MEDIUM',
    `question_count` INTEGER NOT NULL DEFAULT 5,
    `is_ai_generated` BOOLEAN NOT NULL DEFAULT true,
    `last_score` DECIMAL(6, 2) NULL,
    `completed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `generated_quizzes_user_id_updated_at_idx`(`user_id`, `updated_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `generated_questions` (
    `id` VARCHAR(36) NOT NULL,
    `quiz_id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `question_type` ENUM('MCQ_SINGLE', 'TRUE_FALSE', 'FILL_BLANK', 'SHORT_ANSWER', 'DESCRIPTIVE', 'NUMERICAL', 'CODING', 'ASSERTION_REASON', 'MIXED') NOT NULL,
    `difficulty` ENUM('EASY', 'MEDIUM', 'HARD') NOT NULL DEFAULT 'MEDIUM',
    `stem` TEXT NOT NULL,
    `options_json` JSON NULL,
    `correct_answer` TEXT NOT NULL,
    `explanation` TEXT NOT NULL,
    `source_reference` VARCHAR(255) NULL,
    `is_ai_generated` BOOLEAN NOT NULL DEFAULT true,
    `user_answer` TEXT NULL,
    `is_correct` BOOLEAN NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `generated_questions_quiz_id_sort_order_idx`(`quiz_id`, `sort_order`),
    INDEX `generated_questions_user_id_is_correct_idx`(`user_id`, `is_correct`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ai_usage_logs` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `feature` ENUM('TUTOR', 'NOTES', 'MIND_MAP', 'FLASHCARDS', 'QUIZ', 'DOCUMENT_CHAT', 'REVISION') NOT NULL,
    `model_used` VARCHAR(80) NOT NULL,
    `input_tokens` INTEGER NOT NULL DEFAULT 0,
    `output_tokens` INTEGER NOT NULL DEFAULT 0,
    `latency_ms` INTEGER NOT NULL DEFAULT 0,
    `status` ENUM('SUCCESS', 'ERROR', 'UNCONFIGURED') NOT NULL DEFAULT 'SUCCESS',
    `error_message` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ai_usage_logs_user_id_created_at_idx`(`user_id`, `created_at`),
    INDEX `ai_usage_logs_feature_status_idx`(`feature`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `revision_items` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `resource_id` VARCHAR(36) NULL,
    `subject_id` VARCHAR(36) NULL,
    `topic_id` VARCHAR(36) NULL,
    `item_type` ENUM('CONCEPT', 'FORMULA', 'NOTE', 'FLASHCARD', 'WEAK_TOPIC') NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `summary` TEXT NOT NULL,
    `source_reference` VARCHAR(255) NULL,
    `priority_score` INTEGER NOT NULL DEFAULT 50,
    `status` ENUM('DUE', 'REVIEWED', 'MASTERED') NOT NULL DEFAULT 'DUE',
    `next_review_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `revision_items_user_id_status_priority_score_idx`(`user_id`, `status`, `priority_score`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `learning_goals` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `exam_id` VARCHAR(36) NULL,
    `goal_category` ENUM('SCHOOL', 'COLLEGE', 'COMPETITIVE', 'PROFESSIONAL') NOT NULL DEFAULT 'COMPETITIVE',
    `education_level` VARCHAR(120) NOT NULL,
    `course_or_degree` VARCHAR(140) NOT NULL,
    `target_title` VARCHAR(180) NOT NULL,
    `exam_date` DATE NULL,
    `target_score` VARCHAR(80) NULL,
    `subjects_json` JSON NULL,
    `completed_chapters_json` JSON NULL,
    `pending_chapters_json` JSON NULL,
    `strong_subjects_json` JSON NULL,
    `weak_subjects_json` JSON NULL,
    `skill_tags_json` JSON NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `learning_goals_user_id_is_active_idx`(`user_id`, `is_active`),
    INDEX `learning_goals_exam_id_idx`(`exam_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `study_availabilities` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `daily_study_hours` DOUBLE NOT NULL DEFAULT 2.0,
    `preferred_slot` ENUM('MORNING', 'AFTERNOON', 'EVENING', 'NIGHT', 'FLEXIBLE') NOT NULL DEFAULT 'EVENING',
    `preferred_start_time` VARCHAR(8) NULL,
    `weekly_holidays_json` JSON NULL,
    `unavailable_dates_json` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `study_availabilities_user_id_key`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `study_plans` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `goal_id` VARCHAR(36) NULL,
    `exam_id` VARCHAR(36) NULL,
    `title` VARCHAR(180) NOT NULL,
    `plan_kind` ENUM('DAILY', 'WEEKLY', 'MONTHLY', 'EXAM_PREP', 'CHAPTER_SCHEDULE', 'REVISION_SCHEDULE', 'MOCK_SCHEDULE') NOT NULL DEFAULT 'WEEKLY',
    `start_date` DATE NOT NULL,
    `target_date` DATE NOT NULL,
    `daily_target_minutes` INTEGER NOT NULL DEFAULT 90,
    `status` ENUM('ACTIVE', 'PAUSED', 'COMPLETED') NOT NULL DEFAULT 'ACTIVE',
    `explanation` TEXT NULL,
    `schedule_config_json` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `study_plans_user_id_status_idx`(`user_id`, `status`),
    INDEX `study_plans_exam_id_idx`(`exam_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `study_plan_tasks` (
    `id` VARCHAR(36) NOT NULL,
    `plan_id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `subject_id` VARCHAR(36) NULL,
    `subject_name` VARCHAR(120) NOT NULL,
    `chapter_title` VARCHAR(180) NULL,
    `topic_title` VARCHAR(180) NOT NULL,
    `activity_type` ENUM('LEARN_CONCEPT', 'WATCH_LECTURE', 'READ_NOTES', 'SOLVE_PRACTICE', 'COMPLETE_DPP', 'TAKE_MOCK_TEST', 'REVISE_CHAPTER', 'REVIEW_MISTAKES') NOT NULL DEFAULT 'LEARN_CONCEPT',
    `estimated_minutes` INTEGER NOT NULL DEFAULT 45,
    `priority` ENUM('LOW', 'MEDIUM', 'HIGH', 'CRITICAL') NOT NULL DEFAULT 'MEDIUM',
    `scheduled_date` DATE NOT NULL,
    `time_slot_label` VARCHAR(40) NULL,
    `status` ENUM('PENDING', 'IN_PROGRESS', 'COMPLETED', 'MISSED', 'RESCHEDULED') NOT NULL DEFAULT 'PENDING',
    `linked_resource_id` VARCHAR(36) NULL,
    `linked_dpp_or_test_ref` VARCHAR(64) NULL,
    `adaptation_reason` VARCHAR(300) NULL,
    `completed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `study_plan_tasks_user_id_scheduled_date_status_idx`(`user_id`, `scheduled_date`, `status`),
    INDEX `study_plan_tasks_plan_id_idx`(`plan_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `study_sessions` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `plan_task_id` VARCHAR(36) NULL,
    `subject_name` VARCHAR(120) NOT NULL,
    `topic_title` VARCHAR(180) NOT NULL,
    `activity_type` ENUM('LEARN_CONCEPT', 'WATCH_LECTURE', 'READ_NOTES', 'SOLVE_PRACTICE', 'COMPLETE_DPP', 'TAKE_MOCK_TEST', 'REVISE_CHAPTER', 'REVIEW_MISTAKES') NOT NULL DEFAULT 'LEARN_CONCEPT',
    `duration_minutes` INTEGER NOT NULL DEFAULT 30,
    `focus_rating` INTEGER NULL,
    `notes` TEXT NULL,
    `started_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `ended_at` DATETIME(3) NULL,

    INDEX `study_sessions_user_id_started_at_idx`(`user_id`, `started_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `syllabus_progress` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `subject_name` VARCHAR(120) NOT NULL,
    `chapter_title` VARCHAR(180) NOT NULL,
    `topic_title` VARCHAR(180) NOT NULL,
    `status` ENUM('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'NEEDS_REVISION') NOT NULL DEFAULT 'NOT_STARTED',
    `practice_attempts` INTEGER NOT NULL DEFAULT 0,
    `practice_accuracy` DECIMAL(5, 2) NULL,
    `revision_count` INTEGER NOT NULL DEFAULT 0,
    `self_difficulty` INTEGER NULL,
    `last_practiced_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `syllabus_progress_user_id_status_idx`(`user_id`, `status`),
    UNIQUE INDEX `syllabus_progress_user_id_subject_name_chapter_title_topic_t_key`(`user_id`, `subject_name`, `chapter_title`, `topic_title`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `topic_masteries` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `topic_key` VARCHAR(160) NOT NULL,
    `subject_name` VARCHAR(120) NOT NULL,
    `topic_name` VARCHAR(180) NOT NULL,
    `attempts_count` INTEGER NOT NULL DEFAULT 0,
    `correct_count` INTEGER NOT NULL DEFAULT 0,
    `avg_time_seconds` INTEGER NOT NULL DEFAULT 0,
    `mastery_score` DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    `is_weak_topic` BOOLEAN NOT NULL DEFAULT false,
    `weak_reason` VARCHAR(300) NULL,
    `last_evaluated_at` DATETIME(3) NULL,
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `topic_masteries_user_id_is_weak_topic_idx`(`user_id`, `is_weak_topic`),
    UNIQUE INDEX `topic_masteries_user_id_topic_key_key`(`user_id`, `topic_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `revision_schedules` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `source_kind` ENUM('FLASHCARD', 'INCORRECT_QUESTION', 'BOOKMARK', 'WEAK_TOPIC', 'MANUAL') NOT NULL,
    `source_ref_id` VARCHAR(64) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `subject_name` VARCHAR(120) NULL,
    `topic_name` VARCHAR(180) NULL,
    `ease_factor` DOUBLE NOT NULL DEFAULT 2.5,
    `interval_days` INTEGER NOT NULL DEFAULT 1,
    `repetitions` INTEGER NOT NULL DEFAULT 0,
    `due_at` DATETIME(3) NOT NULL,
    `status` ENUM('DUE', 'OVERDUE', 'COMPLETED') NOT NULL DEFAULT 'DUE',
    `last_rating` ENUM('AGAIN', 'DIFFICULT', 'GOOD', 'EASY') NULL,
    `review_count` INTEGER NOT NULL DEFAULT 0,
    `correct_reviews` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `revision_schedules_user_id_status_due_at_idx`(`user_id`, `status`, `due_at`),
    UNIQUE INDEX `revision_schedules_user_id_source_kind_source_ref_id_key`(`user_id`, `source_kind`, `source_ref_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `revision_attempts` (
    `id` VARCHAR(36) NOT NULL,
    `schedule_id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `rating` ENUM('AGAIN', 'DIFFICULT', 'GOOD', 'EASY') NOT NULL,
    `notes` VARCHAR(400) NULL,
    `attempted_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `revision_attempts_user_id_attempted_at_idx`(`user_id`, `attempted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `student_analytics_snapshots` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `snapshot_date` DATE NOT NULL,
    `study_minutes` INTEGER NOT NULL DEFAULT 0,
    `tasks_completed` INTEGER NOT NULL DEFAULT 0,
    `questions_solved` INTEGER NOT NULL DEFAULT 0,
    `correct_count` INTEGER NOT NULL DEFAULT 0,
    `revisions_done` INTEGER NOT NULL DEFAULT 0,
    `metrics_json` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `student_analytics_snapshots_user_id_snapshot_date_idx`(`user_id`, `snapshot_date`),
    UNIQUE INDEX `student_analytics_snapshots_user_id_snapshot_date_key`(`user_id`, `snapshot_date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `study_reminders` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `trigger_type` ENUM('UPCOMING_TASK', 'MISSED_TASK', 'REVISION_DUE', 'EXAM_COUNTDOWN', 'WEEKLY_PROGRESS') NOT NULL,
    `title` VARCHAR(160) NOT NULL,
    `body` VARCHAR(500) NOT NULL,
    `scheduled_for` DATETIME(3) NOT NULL,
    `is_sent` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `study_reminders_user_id_is_sent_scheduled_for_idx`(`user_id`, `is_sent`, `scheduled_for`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `exam_milestones` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `goal_id` VARCHAR(36) NOT NULL,
    `title` VARCHAR(160) NOT NULL,
    `target_date` DATE NOT NULL,
    `is_completed` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `exam_milestones_user_id_target_date_idx`(`user_id`, `target_date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `questions` (
    `id` VARCHAR(36) NOT NULL,
    `exam_id` VARCHAR(36) NULL,
    `subject_id` VARCHAR(36) NULL,
    `chapter_id` VARCHAR(36) NULL,
    `topic_id` VARCHAR(36) NULL,
    `subtopic` VARCHAR(140) NULL,
    `created_by_user_id` VARCHAR(36) NULL,
    `question_type` ENUM('MCQ_SINGLE', 'MCQ_MULTI', 'NUMERICAL', 'TRUE_FALSE', 'FILL_BLANK', 'DESCRIPTIVE', 'CODING', 'SUBJECTIVE') NOT NULL DEFAULT 'MCQ_SINGLE',
    `difficulty` ENUM('EASY', 'MEDIUM', 'HARD') NOT NULL DEFAULT 'MEDIUM',
    `stem_markdown` TEXT NOT NULL,
    `options_json` JSON NULL,
    `correct_answer_key` VARCHAR(255) NOT NULL,
    `accepted_answers_json` JSON NULL,
    `explanation_markdown` TEXT NULL,
    `marks` DECIMAL(6, 2) NOT NULL DEFAULT 4.00,
    `negative_marks` DECIMAL(6, 2) NOT NULL DEFAULT 1.00,
    `recommended_time_seconds` INTEGER NOT NULL DEFAULT 90,
    `is_pyq` BOOLEAN NOT NULL DEFAULT false,
    `pyq_year` INTEGER NULL,
    `is_ai_generated` BOOLEAN NOT NULL DEFAULT false,
    `verification_status` ENUM('VERIFIED_PYQ', 'UNVERIFIED_IMPORTED', 'AI_GENERATED') NOT NULL DEFAULT 'UNVERIFIED_IMPORTED',
    `review_status` ENUM('DRAFT', 'APPROVED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `questions_exam_id_subject_id_chapter_id_topic_id_idx`(`exam_id`, `subject_id`, `chapter_id`, `topic_id`),
    INDEX `questions_topic_id_difficulty_review_status_idx`(`topic_id`, `difficulty`, `review_status`),
    INDEX `questions_is_pyq_pyq_year_verification_status_idx`(`is_pyq`, `pyq_year`, `verification_status`),
    INDEX `questions_is_ai_generated_verification_status_idx`(`is_ai_generated`, `verification_status`),
    INDEX `questions_created_by_user_id_idx`(`created_by_user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `question_options` (
    `id` VARCHAR(36) NOT NULL,
    `question_id` VARCHAR(36) NOT NULL,
    `option_key` VARCHAR(16) NOT NULL,
    `option_text` TEXT NOT NULL,
    `is_correct` BOOLEAN NOT NULL DEFAULT false,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    INDEX `question_options_question_id_sort_order_idx`(`question_id`, `sort_order`),
    UNIQUE INDEX `question_options_question_id_option_key_key`(`question_id`, `option_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `question_sources` (
    `id` VARCHAR(36) NOT NULL,
    `question_id` VARCHAR(36) NOT NULL,
    `source_name` VARCHAR(180) NOT NULL,
    `examination_name` VARCHAR(160) NOT NULL,
    `year` INTEGER NULL,
    `shift_or_paper` VARCHAR(80) NULL,
    `attribution_note` VARCHAR(500) NULL,
    `is_licensed_or_authorized` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `question_sources_question_id_key`(`question_id`),
    INDEX `question_sources_examination_name_year_idx`(`examination_name`, `year`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `question_verifications` (
    `id` VARCHAR(36) NOT NULL,
    `question_id` VARCHAR(36) NOT NULL,
    `status` ENUM('VERIFIED_PYQ', 'UNVERIFIED_IMPORTED', 'AI_GENERATED') NOT NULL DEFAULT 'UNVERIFIED_IMPORTED',
    `verified_by_user_id` VARCHAR(36) NULL,
    `verification_notes` VARCHAR(500) NULL,
    `verified_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `question_verifications_question_id_key`(`question_id`),
    INDEX `question_verifications_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `daily_practice_sets` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `exam_id` VARCHAR(36) NULL,
    `title` VARCHAR(200) NOT NULL,
    `dpp_kind` ENUM('DAILY', 'CHAPTER_WISE', 'MIXED_TOPIC', 'WEAK_TOPIC', 'REVISION') NOT NULL DEFAULT 'DAILY',
    `subject_ids_json` JSON NULL,
    `chapter_ids_json` JSON NULL,
    `difficulty` ENUM('EASY', 'MEDIUM', 'HARD') NOT NULL DEFAULT 'MEDIUM',
    `question_count` INTEGER NOT NULL DEFAULT 10,
    `time_limit_minutes` INTEGER NOT NULL DEFAULT 20,
    `daily_target_count` INTEGER NOT NULL DEFAULT 15,
    `status` ENUM('IN_PROGRESS', 'COMPLETED', 'ABANDONED') NOT NULL DEFAULT 'IN_PROGRESS',
    `score` DECIMAL(8, 2) NULL,
    `max_score` DECIMAL(8, 2) NULL,
    `accuracy_percent` DECIMAL(5, 2) NULL,
    `started_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `completed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `daily_practice_sets_user_id_status_started_at_idx`(`user_id`, `status`, `started_at`),
    INDEX `daily_practice_sets_exam_id_idx`(`exam_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `daily_practice_questions` (
    `id` VARCHAR(36) NOT NULL,
    `dpp_set_id` VARCHAR(36) NOT NULL,
    `question_id` VARCHAR(36) NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `user_answer` TEXT NULL,
    `is_correct` BOOLEAN NULL,
    `marks_awarded` DECIMAL(6, 2) NULL,

    INDEX `daily_practice_questions_dpp_set_id_sort_order_idx`(`dpp_set_id`, `sort_order`),
    UNIQUE INDEX `daily_practice_questions_dpp_set_id_question_id_key`(`dpp_set_id`, `question_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `mock_tests` (
    `id` VARCHAR(36) NOT NULL,
    `exam_id` VARCHAR(36) NOT NULL,
    `created_by_user_id` VARCHAR(36) NULL,
    `title` VARCHAR(200) NOT NULL,
    `test_kind` ENUM('FULL_LENGTH', 'SUBJECT_WISE', 'CHAPTER_WISE', 'SECTIONAL', 'CUSTOM', 'PYQ_PAPER', 'AI_MOCK') NOT NULL DEFAULT 'FULL_LENGTH',
    `duration_minutes` INTEGER NOT NULL DEFAULT 60,
    `total_marks` DECIMAL(8, 2) NOT NULL DEFAULT 100.00,
    `question_count` INTEGER NOT NULL DEFAULT 0,
    `instructions` TEXT NULL,
    `question_ids_json` JSON NULL,
    `is_ai_generated` BOOLEAN NOT NULL DEFAULT false,
    `is_published` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `mock_tests_exam_id_test_kind_is_published_idx`(`exam_id`, `test_kind`, `is_published`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `mock_test_sections` (
    `id` VARCHAR(36) NOT NULL,
    `mock_test_id` VARCHAR(36) NOT NULL,
    `subject_id` VARCHAR(36) NULL,
    `title` VARCHAR(140) NOT NULL,
    `question_count` INTEGER NOT NULL DEFAULT 0,
    `positive_marks` DECIMAL(6, 2) NOT NULL DEFAULT 4.00,
    `negative_marks` DECIMAL(6, 2) NOT NULL DEFAULT 1.00,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    INDEX `mock_test_sections_mock_test_id_sort_order_idx`(`mock_test_id`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `practice_sessions` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `topic_id` VARCHAR(36) NULL,
    `session_type` ENUM('DPP', 'PYQ', 'TOPIC_DRILL', 'FLASHCARD') NOT NULL,
    `total_questions` INTEGER NOT NULL DEFAULT 0,
    `correct_count` INTEGER NOT NULL DEFAULT 0,
    `score` DECIMAL(8, 2) NOT NULL DEFAULT 0.00,
    `status` ENUM('IN_PROGRESS', 'COMPLETED', 'ABANDONED') NOT NULL DEFAULT 'IN_PROGRESS',
    `started_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `completed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `practice_sessions_user_id_session_type_started_at_idx`(`user_id`, `session_type`, `started_at`),
    INDEX `practice_sessions_topic_id_idx`(`topic_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `test_attempts` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `exam_id` VARCHAR(36) NOT NULL,
    `mock_test_id` VARCHAR(36) NULL,
    `title` VARCHAR(180) NOT NULL,
    `status` ENUM('IN_PROGRESS', 'SUBMITTED', 'AUTO_SUBMITTED', 'EVALUATED') NOT NULL DEFAULT 'IN_PROGRESS',
    `config_snapshot_json` JSON NULL,
    `started_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `ends_at` DATETIME(3) NOT NULL,
    `submitted_at` DATETIME(3) NULL,
    `total_score` DECIMAL(8, 2) NULL,
    `max_score` DECIMAL(8, 2) NOT NULL,
    `accuracy_percent` DECIMAL(5, 2) NULL,
    `answers_snapshot_json` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `test_attempts_user_id_status_started_at_idx`(`user_id`, `status`, `started_at`),
    INDEX `test_attempts_exam_id_idx`(`exam_id`),
    INDEX `test_attempts_mock_test_id_idx`(`mock_test_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `test_responses` (
    `id` VARCHAR(36) NOT NULL,
    `attempt_id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `question_id` VARCHAR(36) NOT NULL,
    `section_id` VARCHAR(36) NULL,
    `selected_answer` TEXT NULL,
    `is_marked_for_review` BOOLEAN NOT NULL DEFAULT false,
    `time_spent_seconds` INTEGER NOT NULL DEFAULT 0,
    `is_correct` BOOLEAN NULL,
    `marks_awarded` DECIMAL(6, 2) NULL,
    `ai_estimated_score` DECIMAL(6, 2) NULL,
    `is_ai_estimated` BOOLEAN NOT NULL DEFAULT false,
    `evaluation_note` TEXT NULL,
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `test_responses_user_id_question_id_idx`(`user_id`, `question_id`),
    UNIQUE INDEX `test_responses_attempt_id_question_id_key`(`attempt_id`, `question_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `test_results` (
    `id` VARCHAR(36) NOT NULL,
    `attempt_id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `total_score` DECIMAL(8, 2) NOT NULL,
    `max_score` DECIMAL(8, 2) NOT NULL,
    `accuracy_percent` DECIMAL(5, 2) NOT NULL,
    `correct_count` INTEGER NOT NULL DEFAULT 0,
    `incorrect_count` INTEGER NOT NULL DEFAULT 0,
    `unanswered_count` INTEGER NOT NULL DEFAULT 0,
    `has_ai_estimated_subjective` BOOLEAN NOT NULL DEFAULT false,
    `topic_breakdown_json` JSON NULL,
    `subject_breakdown_json` JSON NULL,
    `completed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `test_results_attempt_id_key`(`attempt_id`),
    INDEX `test_results_user_id_completed_at_idx`(`user_id`, `completed_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `question_collections` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `description` VARCHAR(400) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `question_collections_user_id_idx`(`user_id`),
    UNIQUE INDEX `question_collections_user_id_name_key`(`user_id`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `question_bookmarks` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `question_id` VARCHAR(36) NOT NULL,
    `collection_id` VARCHAR(36) NULL,
    `personal_note` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `question_bookmarks_collection_id_idx`(`collection_id`),
    UNIQUE INDEX `question_bookmarks_user_id_question_id_key`(`user_id`, `question_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `incorrect_questions` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `question_id` VARCHAR(36) NOT NULL,
    `attempt_id` VARCHAR(36) NULL,
    `dpp_set_id` VARCHAR(36) NULL,
    `source_type` ENUM('MOCK_TEST', 'DPP', 'PYQ') NOT NULL DEFAULT 'MOCK_TEST',
    `times_missed` INTEGER NOT NULL DEFAULT 1,
    `last_missed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `mastered` BOOLEAN NOT NULL DEFAULT false,
    `notes` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `incorrect_questions_user_id_mastered_last_missed_at_idx`(`user_id`, `mastered`, `last_missed_at`),
    UNIQUE INDEX `incorrect_questions_user_id_question_id_key`(`user_id`, `question_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notifications` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `category` ENUM('REMINDER', 'EXAM', 'DPP', 'AI', 'SYSTEM', 'STUDY_REMINDER', 'DAILY_TARGET', 'MISSED_TASK', 'REVISION_REMINDER', 'EXAM_COUNTDOWN', 'UPCOMING_DEADLINE', 'MOCK_RESULT', 'WEAK_TOPIC', 'MILESTONE', 'CAREER_RECOMMENDATION', 'SECURITY_ALERT', 'ANNOUNCEMENT') NOT NULL DEFAULT 'SYSTEM',
    `title` VARCHAR(160) NOT NULL,
    `body` VARCHAR(500) NOT NULL,
    `deep_link` VARCHAR(255) NULL,
    `metadata_json` JSON NULL,
    `reminder_id` VARCHAR(36) NULL,
    `announcement_id` VARCHAR(36) NULL,
    `is_read` BOOLEAN NOT NULL DEFAULT false,
    `read_at` DATETIME(3) NULL,
    `expires_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `notifications_user_id_is_read_created_at_idx`(`user_id`, `is_read`, `created_at`),
    INDEX `notifications_user_id_category_created_at_idx`(`user_id`, `category`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notification_preferences` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `preferred_reminder_time` VARCHAR(5) NOT NULL DEFAULT '08:00',
    `timezone` VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
    `quiet_hours_start` VARCHAR(5) NULL,
    `quiet_hours_end` VARCHAR(5) NULL,
    `email_enabled` BOOLEAN NOT NULL DEFAULT true,
    `push_enabled` BOOLEAN NOT NULL DEFAULT true,
    `in_app_enabled` BOOLEAN NOT NULL DEFAULT true,
    `weekly_report_enabled` BOOLEAN NOT NULL DEFAULT true,
    `reminder_frequency` ENUM('ONCE', 'DAILY', 'WEEKLY') NOT NULL DEFAULT 'DAILY',
    `enabled_categories_json` JSON NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `notification_preferences_user_id_key`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notification_devices` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `platform` ENUM('ANDROID', 'WEB') NOT NULL DEFAULT 'ANDROID',
    `device_token` VARCHAR(512) NOT NULL,
    `device_name` VARCHAR(120) NULL,
    `app_version` VARCHAR(40) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `last_seen_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `invalidated_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `notification_devices_user_id_is_active_idx`(`user_id`, `is_active`),
    UNIQUE INDEX `notification_devices_user_id_device_token_key`(`user_id`, `device_token`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notification_deliveries` (
    `id` VARCHAR(36) NOT NULL,
    `notification_id` VARCHAR(36) NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `channel` ENUM('IN_APP', 'PUSH', 'EMAIL') NOT NULL,
    `template_key` VARCHAR(80) NULL,
    `recipient` VARCHAR(255) NULL,
    `status` ENUM('PENDING', 'SENT', 'DELIVERED', 'FAILED', 'SKIPPED_PREFERENCE', 'SKIPPED_QUIET_HOURS', 'NOT_CONFIGURED') NOT NULL DEFAULT 'PENDING',
    `provider_name` VARCHAR(80) NULL,
    `provider_message_id` VARCHAR(180) NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `max_attempts` INTEGER NOT NULL DEFAULT 3,
    `last_error` VARCHAR(500) NULL,
    `next_retry_at` DATETIME(3) NULL,
    `sent_at` DATETIME(3) NULL,
    `dedupe_key` VARCHAR(180) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `notification_deliveries_dedupe_key_key`(`dedupe_key`),
    INDEX `notification_deliveries_status_next_retry_at_idx`(`status`, `next_retry_at`),
    INDEX `notification_deliveries_user_id_channel_created_at_idx`(`user_id`, `channel`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reminders` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `source_study_reminder_id` VARCHAR(36) NULL,
    `reminder_type` ENUM('DAILY_SCHEDULE', 'PENDING_TASK', 'MISSED_TASK', 'REVISION_DUE', 'OVERDUE_REVISION', 'EXAM_COUNTDOWN', 'WEEKLY_PROGRESS', 'CUSTOM') NOT NULL DEFAULT 'CUSTOM',
    `title` VARCHAR(160) NOT NULL,
    `message` VARCHAR(500) NOT NULL,
    `scheduled_time` VARCHAR(5) NOT NULL DEFAULT '08:00',
    `next_trigger_at` DATETIME(3) NOT NULL,
    `timezone` VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
    `frequency` ENUM('ONCE', 'DAILY', 'WEEKLY') NOT NULL DEFAULT 'DAILY',
    `is_enabled` BOOLEAN NOT NULL DEFAULT true,
    `respect_quiet_hours` BOOLEAN NOT NULL DEFAULT true,
    `last_triggered_at` DATETIME(3) NULL,
    `dedupe_window_key` VARCHAR(120) NULL,
    `last_delivery_status` ENUM('PENDING', 'SENT', 'DELIVERED', 'FAILED', 'SKIPPED_PREFERENCE', 'SKIPPED_QUIET_HOURS', 'NOT_CONFIGURED') NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `reminders_user_id_is_enabled_next_trigger_at_idx`(`user_id`, `is_enabled`, `next_trigger_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `achievements` (
    `id` VARCHAR(36) NOT NULL,
    `code` VARCHAR(64) NOT NULL,
    `title` VARCHAR(160) NOT NULL,
    `description` VARCHAR(400) NOT NULL,
    `category` VARCHAR(64) NOT NULL,
    `points` INTEGER NOT NULL DEFAULT 25,
    `condition_type` ENUM('STUDY_SESSIONS', 'COMPLETED_CHAPTERS', 'MOCK_TESTS', 'REVISION_SESSIONS', 'STREAK_DAYS', 'QUESTIONS_ATTEMPTED', 'TOPIC_ACCURACY_IMPROVEMENT', 'COMPLETED_ROADMAP', 'COMPLETED_CODING_PROJECT') NOT NULL,
    `threshold` INTEGER NOT NULL DEFAULT 1,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `achievements_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_achievements` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `achievement_id` VARCHAR(36) NOT NULL,
    `evidence_json` JSON NULL,
    `earned_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `user_achievements_user_id_earned_at_idx`(`user_id`, `earned_at`),
    UNIQUE INDEX `user_achievements_user_id_achievement_id_key`(`user_id`, `achievement_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `student_streaks` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `current_streak` INTEGER NOT NULL DEFAULT 0,
    `longest_streak` INTEGER NOT NULL DEFAULT 0,
    `timezone` VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
    `last_activity_date_key` VARCHAR(10) NULL,
    `total_active_days` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `student_streaks_user_id_key`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `student_points` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `total_points` INTEGER NOT NULL DEFAULT 0,
    `weekly_points` INTEGER NOT NULL DEFAULT 0,
    `monthly_points` INTEGER NOT NULL DEFAULT 0,
    `level` INTEGER NOT NULL DEFAULT 1,
    `last_awarded_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `student_points_user_id_key`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `announcements` (
    `id` VARCHAR(36) NOT NULL,
    `created_by_id` VARCHAR(36) NOT NULL,
    `title` VARCHAR(180) NOT NULL,
    `body` TEXT NOT NULL,
    `target_audience` ENUM('ALL', 'STUDENTS', 'EDUCATORS', 'CATEGORY') NOT NULL DEFAULT 'ALL',
    `target_category` ENUM('SCHOOL', 'COLLEGE', 'COMPETITIVE', 'PROFESSIONAL') NULL,
    `priority` ENUM('NORMAL', 'IMPORTANT', 'URGENT') NOT NULL DEFAULT 'NORMAL',
    `deep_link` VARCHAR(255) NULL,
    `is_published` BOOLEAN NOT NULL DEFAULT false,
    `published_at` DATETIME(3) NULL,
    `expires_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `announcements_is_published_published_at_idx`(`is_published`, `published_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `support_tickets` (
    `id` VARCHAR(36) NOT NULL,
    `ticket_number` VARCHAR(32) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `category` ENUM('TECHNICAL', 'LOGIN', 'INCORRECT_QUESTION', 'INCORRECT_EXPLANATION', 'AI_TUTOR', 'UPLOAD_FAILURE', 'FEATURE_REQUEST', 'GENERAL_FEEDBACK') NOT NULL DEFAULT 'TECHNICAL',
    `subject` VARCHAR(180) NOT NULL,
    `description` TEXT NOT NULL,
    `attachment_url` VARCHAR(500) NULL,
    `related_question_id` VARCHAR(36) NULL,
    `status` ENUM('OPEN', 'IN_PROGRESS', 'WAITING_FOR_STUDENT', 'RESOLVED', 'CLOSED') NOT NULL DEFAULT 'OPEN',
    `assigned_admin_id` VARCHAR(36) NULL,
    `resolved_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `support_tickets_ticket_number_key`(`ticket_number`),
    INDEX `support_tickets_user_id_status_created_at_idx`(`user_id`, `status`, `created_at`),
    INDEX `support_tickets_status_created_at_idx`(`status`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `support_responses` (
    `id` VARCHAR(36) NOT NULL,
    `ticket_id` VARCHAR(36) NOT NULL,
    `author_id` VARCHAR(36) NOT NULL,
    `author_role` ENUM('STUDENT', 'EDUCATOR', 'MODERATOR', 'ADMIN', 'SUPER_ADMIN') NOT NULL,
    `message` TEXT NOT NULL,
    `is_internal_note` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `support_responses_ticket_id_created_at_idx`(`ticket_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `admin_activity_logs` (
    `id` VARCHAR(36) NOT NULL,
    `admin_id` VARCHAR(36) NOT NULL,
    `action` VARCHAR(100) NOT NULL,
    `target_type` VARCHAR(64) NOT NULL,
    `target_id` VARCHAR(64) NULL,
    `summary` VARCHAR(300) NOT NULL,
    `details_json` JSON NULL,
    `ip_address` VARCHAR(45) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `admin_activity_logs_admin_id_created_at_idx`(`admin_id`, `created_at`),
    INDEX `admin_activity_logs_action_created_at_idx`(`action`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `external_learning_platforms` (
    `id` VARCHAR(36) NOT NULL,
    `code` VARCHAR(48) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `official_domains_json` JSON NOT NULL,
    `api_integration_status` VARCHAR(40) NOT NULL DEFAULT 'DISABLED_UNOFFICIAL',
    `official_api_available` BOOLEAN NOT NULL DEFAULT false,
    `direct_sync_enabled` BOOLEAN NOT NULL DEFAULT false,
    `documentation_url` VARCHAR(500) NULL,
    `status_note` VARCHAR(500) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `external_learning_platforms_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `external_courses` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `platform_id` VARCHAR(36) NOT NULL,
    `course_name` VARCHAR(200) NOT NULL,
    `exam_category` VARCHAR(60) NOT NULL DEFAULT 'NEET',
    `source_url` VARCHAR(1000) NULL,
    `description` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `external_courses_user_id_platform_id_idx`(`user_id`, `platform_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `connected_batches` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `platform_id` VARCHAR(36) NOT NULL,
    `course_id` VARCHAR(36) NULL,
    `batch_name` VARCHAR(200) NOT NULL,
    `batch_url` VARCHAR(1000) NOT NULL,
    `exam_category` VARCHAR(60) NOT NULL DEFAULT 'NEET',
    `start_date` DATETIME(3) NULL,
    `end_date` DATETIME(3) NULL,
    `status` VARCHAR(24) NOT NULL DEFAULT 'CONNECTED',
    `notes` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `connected_batches_user_id_status_created_at_idx`(`user_id`, `status`, `created_at`),
    INDEX `connected_batches_platform_id_idx`(`platform_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `batch_subjects` (
    `id` VARCHAR(36) NOT NULL,
    `batch_id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `teacher_name` VARCHAR(120) NULL,
    `color_hex` VARCHAR(16) NULL,
    `order_index` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `batch_subjects_batch_id_order_index_idx`(`batch_id`, `order_index`),
    INDEX `batch_subjects_user_id_batch_id_idx`(`user_id`, `batch_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `batch_chapters` (
    `id` VARCHAR(36) NOT NULL,
    `batch_id` VARCHAR(36) NOT NULL,
    `subject_id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `order_index` INTEGER NOT NULL DEFAULT 0,
    `notes` TEXT NULL,
    `is_completed` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `batch_chapters_subject_id_order_index_idx`(`subject_id`, `order_index`),
    INDEX `batch_chapters_user_id_batch_id_idx`(`user_id`, `batch_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `batch_lecture_links` (
    `id` VARCHAR(36) NOT NULL,
    `batch_id` VARCHAR(36) NOT NULL,
    `subject_id` VARCHAR(36) NULL,
    `chapter_id` VARCHAR(36) NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `item_type` VARCHAR(24) NOT NULL DEFAULT 'LECTURE',
    `title` VARCHAR(200) NOT NULL,
    `external_url` VARCHAR(1000) NOT NULL,
    `notes` TEXT NULL,
    `is_completed` BOOLEAN NOT NULL DEFAULT false,
    `duration_minutes` INTEGER NULL,
    `order_index` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `batch_lecture_links_batch_id_item_type_idx`(`batch_id`, `item_type`),
    INDEX `batch_lecture_links_user_id_batch_id_idx`(`user_id`, `batch_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `batch_study_progress` (
    `id` VARCHAR(36) NOT NULL,
    `batch_id` VARCHAR(36) NOT NULL,
    `subject_id` VARCHAR(36) NULL,
    `chapter_id` VARCHAR(36) NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `completed_lectures` INTEGER NOT NULL DEFAULT 0,
    `total_lectures` INTEGER NOT NULL DEFAULT 0,
    `completed_dpps` INTEGER NOT NULL DEFAULT 0,
    `total_dpps` INTEGER NOT NULL DEFAULT 0,
    `completed_tests` INTEGER NOT NULL DEFAULT 0,
    `total_tests` INTEGER NOT NULL DEFAULT 0,
    `study_minutes` INTEGER NOT NULL DEFAULT 0,
    `personal_notes_count` INTEGER NOT NULL DEFAULT 0,
    `last_studied_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `batch_study_progress_batch_id_idx`(`batch_id`),
    UNIQUE INDEX `batch_study_progress_user_id_batch_id_key`(`user_id`, `batch_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `imported_learning_materials` (
    `id` VARCHAR(36) NOT NULL,
    `batch_id` VARCHAR(36) NOT NULL,
    `subject_id` VARCHAR(36) NULL,
    `chapter_id` VARCHAR(36) NULL,
    `resource_id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `material_category` VARCHAR(40) NOT NULL DEFAULT 'PW_PDF_NOTES',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `imported_learning_materials_user_id_batch_id_idx`(`user_id`, `batch_id`),
    INDEX `imported_learning_materials_resource_id_idx`(`resource_id`),
    UNIQUE INDEX `imported_learning_materials_batch_id_resource_id_key`(`batch_id`, `resource_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_role_id_fkey` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_profiles` ADD CONSTRAINT `user_profiles_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_profiles` ADD CONSTRAINT `user_profiles_target_exam_id_fkey` FOREIGN KEY (`target_exam_id`) REFERENCES `exams`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_sessions` ADD CONSTRAINT `user_sessions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `verification_tokens` ADD CONSTRAINT `verification_tokens_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `otp_records` ADD CONSTRAINT `otp_records_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `password_reset_tokens` ADD CONSTRAINT `password_reset_tokens_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `audit_events` ADD CONSTRAINT `audit_events_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_settings` ADD CONSTRAINT `user_settings_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `subjects` ADD CONSTRAINT `subjects_exam_id_fkey` FOREIGN KEY (`exam_id`) REFERENCES `exams`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `exam_subjects` ADD CONSTRAINT `exam_subjects_exam_id_fkey` FOREIGN KEY (`exam_id`) REFERENCES `exams`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `exam_subjects` ADD CONSTRAINT `exam_subjects_subject_id_fkey` FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `exam_sections` ADD CONSTRAINT `exam_sections_exam_id_fkey` FOREIGN KEY (`exam_id`) REFERENCES `exams`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `exam_sections` ADD CONSTRAINT `exam_sections_subject_id_fkey` FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `syllabuses` ADD CONSTRAINT `syllabuses_exam_id_fkey` FOREIGN KEY (`exam_id`) REFERENCES `exams`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `syllabuses` ADD CONSTRAINT `syllabuses_subject_id_fkey` FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `chapters` ADD CONSTRAINT `chapters_syllabus_id_fkey` FOREIGN KEY (`syllabus_id`) REFERENCES `syllabuses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `topics` ADD CONSTRAINT `topics_chapter_id_fkey` FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `topics` ADD CONSTRAINT `topics_parent_topic_id_fkey` FOREIGN KEY (`parent_topic_id`) REFERENCES `topics`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `resource_folders` ADD CONSTRAINT `resource_folders_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `resource_folders` ADD CONSTRAINT `resource_folders_parent_folder_id_fkey` FOREIGN KEY (`parent_folder_id`) REFERENCES `resource_folders`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `learning_resources` ADD CONSTRAINT `learning_resources_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `learning_resources` ADD CONSTRAINT `learning_resources_folder_id_fkey` FOREIGN KEY (`folder_id`) REFERENCES `resource_folders`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `learning_resources` ADD CONSTRAINT `learning_resources_subject_id_fkey` FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `learning_resources` ADD CONSTRAINT `learning_resources_exam_id_fkey` FOREIGN KEY (`exam_id`) REFERENCES `exams`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `learning_resources` ADD CONSTRAINT `learning_resources_chapter_id_fkey` FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `learning_resources` ADD CONSTRAINT `learning_resources_topic_id_fkey` FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `resource_files` ADD CONSTRAINT `resource_files_resource_id_fkey` FOREIGN KEY (`resource_id`) REFERENCES `learning_resources`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `resource_files` ADD CONSTRAINT `resource_files_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `extracted_contents` ADD CONSTRAINT `extracted_contents_resource_id_fkey` FOREIGN KEY (`resource_id`) REFERENCES `learning_resources`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `extracted_contents` ADD CONSTRAINT `extracted_contents_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `resource_processing_jobs` ADD CONSTRAINT `resource_processing_jobs_resource_id_fkey` FOREIGN KEY (`resource_id`) REFERENCES `learning_resources`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `resource_processing_jobs` ADD CONSTRAINT `resource_processing_jobs_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `resource_sources` ADD CONSTRAINT `resource_sources_resource_id_fkey` FOREIGN KEY (`resource_id`) REFERENCES `learning_resources`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `resource_sources` ADD CONSTRAINT `resource_sources_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `resource_transcripts` ADD CONSTRAINT `resource_transcripts_resource_id_fkey` FOREIGN KEY (`resource_id`) REFERENCES `learning_resources`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `resource_transcripts` ADD CONSTRAINT `resource_transcripts_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `resource_tags` ADD CONSTRAINT `resource_tags_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `resource_tag_links` ADD CONSTRAINT `resource_tag_links_resource_id_fkey` FOREIGN KEY (`resource_id`) REFERENCES `learning_resources`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `resource_tag_links` ADD CONSTRAINT `resource_tag_links_tag_id_fkey` FOREIGN KEY (`tag_id`) REFERENCES `resource_tags`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `document_chunks` ADD CONSTRAINT `document_chunks_resource_id_fkey` FOREIGN KEY (`resource_id`) REFERENCES `learning_resources`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `document_chunks` ADD CONSTRAINT `document_chunks_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ai_conversations` ADD CONSTRAINT `ai_conversations_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ai_conversations` ADD CONSTRAINT `ai_conversations_resource_id_fkey` FOREIGN KEY (`resource_id`) REFERENCES `learning_resources`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ai_conversations` ADD CONSTRAINT `ai_conversations_subject_id_fkey` FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ai_conversations` ADD CONSTRAINT `ai_conversations_exam_id_fkey` FOREIGN KEY (`exam_id`) REFERENCES `exams`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ai_conversations` ADD CONSTRAINT `ai_conversations_topic_id_fkey` FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ai_messages` ADD CONSTRAINT `ai_messages_conversation_id_fkey` FOREIGN KEY (`conversation_id`) REFERENCES `ai_conversations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ai_messages` ADD CONSTRAINT `ai_messages_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `generated_notes` ADD CONSTRAINT `generated_notes_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `generated_notes` ADD CONSTRAINT `generated_notes_resource_id_fkey` FOREIGN KEY (`resource_id`) REFERENCES `learning_resources`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `generated_notes` ADD CONSTRAINT `generated_notes_subject_id_fkey` FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `generated_notes` ADD CONSTRAINT `generated_notes_exam_id_fkey` FOREIGN KEY (`exam_id`) REFERENCES `exams`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `generated_notes` ADD CONSTRAINT `generated_notes_topic_id_fkey` FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `mind_maps` ADD CONSTRAINT `mind_maps_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `mind_maps` ADD CONSTRAINT `mind_maps_resource_id_fkey` FOREIGN KEY (`resource_id`) REFERENCES `learning_resources`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `mind_maps` ADD CONSTRAINT `mind_maps_subject_id_fkey` FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `mind_maps` ADD CONSTRAINT `mind_maps_exam_id_fkey` FOREIGN KEY (`exam_id`) REFERENCES `exams`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `mind_maps` ADD CONSTRAINT `mind_maps_topic_id_fkey` FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `flashcard_decks` ADD CONSTRAINT `flashcard_decks_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `flashcard_decks` ADD CONSTRAINT `flashcard_decks_resource_id_fkey` FOREIGN KEY (`resource_id`) REFERENCES `learning_resources`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `flashcard_decks` ADD CONSTRAINT `flashcard_decks_subject_id_fkey` FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `flashcard_decks` ADD CONSTRAINT `flashcard_decks_exam_id_fkey` FOREIGN KEY (`exam_id`) REFERENCES `exams`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `flashcard_decks` ADD CONSTRAINT `flashcard_decks_topic_id_fkey` FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `flashcards` ADD CONSTRAINT `flashcards_deck_id_fkey` FOREIGN KEY (`deck_id`) REFERENCES `flashcard_decks`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `flashcards` ADD CONSTRAINT `flashcards_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `generated_quizzes` ADD CONSTRAINT `generated_quizzes_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `generated_quizzes` ADD CONSTRAINT `generated_quizzes_resource_id_fkey` FOREIGN KEY (`resource_id`) REFERENCES `learning_resources`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `generated_quizzes` ADD CONSTRAINT `generated_quizzes_subject_id_fkey` FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `generated_quizzes` ADD CONSTRAINT `generated_quizzes_exam_id_fkey` FOREIGN KEY (`exam_id`) REFERENCES `exams`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `generated_quizzes` ADD CONSTRAINT `generated_quizzes_topic_id_fkey` FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `generated_questions` ADD CONSTRAINT `generated_questions_quiz_id_fkey` FOREIGN KEY (`quiz_id`) REFERENCES `generated_quizzes`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `generated_questions` ADD CONSTRAINT `generated_questions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ai_usage_logs` ADD CONSTRAINT `ai_usage_logs_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `revision_items` ADD CONSTRAINT `revision_items_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `revision_items` ADD CONSTRAINT `revision_items_resource_id_fkey` FOREIGN KEY (`resource_id`) REFERENCES `learning_resources`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `revision_items` ADD CONSTRAINT `revision_items_subject_id_fkey` FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `revision_items` ADD CONSTRAINT `revision_items_topic_id_fkey` FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `learning_goals` ADD CONSTRAINT `learning_goals_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `learning_goals` ADD CONSTRAINT `learning_goals_exam_id_fkey` FOREIGN KEY (`exam_id`) REFERENCES `exams`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `study_availabilities` ADD CONSTRAINT `study_availabilities_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `study_plans` ADD CONSTRAINT `study_plans_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `study_plans` ADD CONSTRAINT `study_plans_goal_id_fkey` FOREIGN KEY (`goal_id`) REFERENCES `learning_goals`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `study_plans` ADD CONSTRAINT `study_plans_exam_id_fkey` FOREIGN KEY (`exam_id`) REFERENCES `exams`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `study_plan_tasks` ADD CONSTRAINT `study_plan_tasks_plan_id_fkey` FOREIGN KEY (`plan_id`) REFERENCES `study_plans`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `study_plan_tasks` ADD CONSTRAINT `study_plan_tasks_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `study_sessions` ADD CONSTRAINT `study_sessions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `study_sessions` ADD CONSTRAINT `study_sessions_plan_task_id_fkey` FOREIGN KEY (`plan_task_id`) REFERENCES `study_plan_tasks`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `syllabus_progress` ADD CONSTRAINT `syllabus_progress_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `topic_masteries` ADD CONSTRAINT `topic_masteries_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `revision_schedules` ADD CONSTRAINT `revision_schedules_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `revision_attempts` ADD CONSTRAINT `revision_attempts_schedule_id_fkey` FOREIGN KEY (`schedule_id`) REFERENCES `revision_schedules`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `revision_attempts` ADD CONSTRAINT `revision_attempts_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `student_analytics_snapshots` ADD CONSTRAINT `student_analytics_snapshots_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `study_reminders` ADD CONSTRAINT `study_reminders_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `exam_milestones` ADD CONSTRAINT `exam_milestones_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `exam_milestones` ADD CONSTRAINT `exam_milestones_goal_id_fkey` FOREIGN KEY (`goal_id`) REFERENCES `learning_goals`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `questions` ADD CONSTRAINT `questions_exam_id_fkey` FOREIGN KEY (`exam_id`) REFERENCES `exams`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `questions` ADD CONSTRAINT `questions_subject_id_fkey` FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `questions` ADD CONSTRAINT `questions_chapter_id_fkey` FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `questions` ADD CONSTRAINT `questions_topic_id_fkey` FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `questions` ADD CONSTRAINT `questions_created_by_user_id_fkey` FOREIGN KEY (`created_by_user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `question_options` ADD CONSTRAINT `question_options_question_id_fkey` FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `question_sources` ADD CONSTRAINT `question_sources_question_id_fkey` FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `question_verifications` ADD CONSTRAINT `question_verifications_question_id_fkey` FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `question_verifications` ADD CONSTRAINT `question_verifications_verified_by_user_id_fkey` FOREIGN KEY (`verified_by_user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `daily_practice_sets` ADD CONSTRAINT `daily_practice_sets_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `daily_practice_sets` ADD CONSTRAINT `daily_practice_sets_exam_id_fkey` FOREIGN KEY (`exam_id`) REFERENCES `exams`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `daily_practice_questions` ADD CONSTRAINT `daily_practice_questions_dpp_set_id_fkey` FOREIGN KEY (`dpp_set_id`) REFERENCES `daily_practice_sets`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `daily_practice_questions` ADD CONSTRAINT `daily_practice_questions_question_id_fkey` FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `mock_tests` ADD CONSTRAINT `mock_tests_exam_id_fkey` FOREIGN KEY (`exam_id`) REFERENCES `exams`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `mock_tests` ADD CONSTRAINT `mock_tests_created_by_user_id_fkey` FOREIGN KEY (`created_by_user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `mock_test_sections` ADD CONSTRAINT `mock_test_sections_mock_test_id_fkey` FOREIGN KEY (`mock_test_id`) REFERENCES `mock_tests`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `mock_test_sections` ADD CONSTRAINT `mock_test_sections_subject_id_fkey` FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `practice_sessions` ADD CONSTRAINT `practice_sessions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `practice_sessions` ADD CONSTRAINT `practice_sessions_topic_id_fkey` FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `test_attempts` ADD CONSTRAINT `test_attempts_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `test_attempts` ADD CONSTRAINT `test_attempts_exam_id_fkey` FOREIGN KEY (`exam_id`) REFERENCES `exams`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `test_attempts` ADD CONSTRAINT `test_attempts_mock_test_id_fkey` FOREIGN KEY (`mock_test_id`) REFERENCES `mock_tests`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `test_responses` ADD CONSTRAINT `test_responses_attempt_id_fkey` FOREIGN KEY (`attempt_id`) REFERENCES `test_attempts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `test_responses` ADD CONSTRAINT `test_responses_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `test_responses` ADD CONSTRAINT `test_responses_question_id_fkey` FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `test_responses` ADD CONSTRAINT `test_responses_section_id_fkey` FOREIGN KEY (`section_id`) REFERENCES `mock_test_sections`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `test_results` ADD CONSTRAINT `test_results_attempt_id_fkey` FOREIGN KEY (`attempt_id`) REFERENCES `test_attempts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `test_results` ADD CONSTRAINT `test_results_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `question_collections` ADD CONSTRAINT `question_collections_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `question_bookmarks` ADD CONSTRAINT `question_bookmarks_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `question_bookmarks` ADD CONSTRAINT `question_bookmarks_question_id_fkey` FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `question_bookmarks` ADD CONSTRAINT `question_bookmarks_collection_id_fkey` FOREIGN KEY (`collection_id`) REFERENCES `question_collections`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `incorrect_questions` ADD CONSTRAINT `incorrect_questions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `incorrect_questions` ADD CONSTRAINT `incorrect_questions_question_id_fkey` FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `incorrect_questions` ADD CONSTRAINT `incorrect_questions_attempt_id_fkey` FOREIGN KEY (`attempt_id`) REFERENCES `test_attempts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `incorrect_questions` ADD CONSTRAINT `incorrect_questions_dpp_set_id_fkey` FOREIGN KEY (`dpp_set_id`) REFERENCES `daily_practice_sets`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_announcement_id_fkey` FOREIGN KEY (`announcement_id`) REFERENCES `announcements`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notification_preferences` ADD CONSTRAINT `notification_preferences_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notification_devices` ADD CONSTRAINT `notification_devices_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notification_deliveries` ADD CONSTRAINT `notification_deliveries_notification_id_fkey` FOREIGN KEY (`notification_id`) REFERENCES `notifications`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notification_deliveries` ADD CONSTRAINT `notification_deliveries_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reminders` ADD CONSTRAINT `reminders_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_achievements` ADD CONSTRAINT `user_achievements_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_achievements` ADD CONSTRAINT `user_achievements_achievement_id_fkey` FOREIGN KEY (`achievement_id`) REFERENCES `achievements`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `student_streaks` ADD CONSTRAINT `student_streaks_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `student_points` ADD CONSTRAINT `student_points_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `announcements` ADD CONSTRAINT `announcements_created_by_id_fkey` FOREIGN KEY (`created_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `support_tickets` ADD CONSTRAINT `support_tickets_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `support_tickets` ADD CONSTRAINT `support_tickets_assigned_admin_id_fkey` FOREIGN KEY (`assigned_admin_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `support_responses` ADD CONSTRAINT `support_responses_ticket_id_fkey` FOREIGN KEY (`ticket_id`) REFERENCES `support_tickets`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `support_responses` ADD CONSTRAINT `support_responses_author_id_fkey` FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `admin_activity_logs` ADD CONSTRAINT `admin_activity_logs_admin_id_fkey` FOREIGN KEY (`admin_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `external_courses` ADD CONSTRAINT `external_courses_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `external_courses` ADD CONSTRAINT `external_courses_platform_id_fkey` FOREIGN KEY (`platform_id`) REFERENCES `external_learning_platforms`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `connected_batches` ADD CONSTRAINT `connected_batches_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `connected_batches` ADD CONSTRAINT `connected_batches_platform_id_fkey` FOREIGN KEY (`platform_id`) REFERENCES `external_learning_platforms`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `connected_batches` ADD CONSTRAINT `connected_batches_course_id_fkey` FOREIGN KEY (`course_id`) REFERENCES `external_courses`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `batch_subjects` ADD CONSTRAINT `batch_subjects_batch_id_fkey` FOREIGN KEY (`batch_id`) REFERENCES `connected_batches`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `batch_subjects` ADD CONSTRAINT `batch_subjects_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `batch_chapters` ADD CONSTRAINT `batch_chapters_batch_id_fkey` FOREIGN KEY (`batch_id`) REFERENCES `connected_batches`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `batch_chapters` ADD CONSTRAINT `batch_chapters_subject_id_fkey` FOREIGN KEY (`subject_id`) REFERENCES `batch_subjects`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `batch_chapters` ADD CONSTRAINT `batch_chapters_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `batch_lecture_links` ADD CONSTRAINT `batch_lecture_links_batch_id_fkey` FOREIGN KEY (`batch_id`) REFERENCES `connected_batches`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `batch_lecture_links` ADD CONSTRAINT `batch_lecture_links_subject_id_fkey` FOREIGN KEY (`subject_id`) REFERENCES `batch_subjects`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `batch_lecture_links` ADD CONSTRAINT `batch_lecture_links_chapter_id_fkey` FOREIGN KEY (`chapter_id`) REFERENCES `batch_chapters`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `batch_lecture_links` ADD CONSTRAINT `batch_lecture_links_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `batch_study_progress` ADD CONSTRAINT `batch_study_progress_batch_id_fkey` FOREIGN KEY (`batch_id`) REFERENCES `connected_batches`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `batch_study_progress` ADD CONSTRAINT `batch_study_progress_subject_id_fkey` FOREIGN KEY (`subject_id`) REFERENCES `batch_subjects`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `batch_study_progress` ADD CONSTRAINT `batch_study_progress_chapter_id_fkey` FOREIGN KEY (`chapter_id`) REFERENCES `batch_chapters`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `batch_study_progress` ADD CONSTRAINT `batch_study_progress_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `imported_learning_materials` ADD CONSTRAINT `imported_learning_materials_batch_id_fkey` FOREIGN KEY (`batch_id`) REFERENCES `connected_batches`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `imported_learning_materials` ADD CONSTRAINT `imported_learning_materials_subject_id_fkey` FOREIGN KEY (`subject_id`) REFERENCES `batch_subjects`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `imported_learning_materials` ADD CONSTRAINT `imported_learning_materials_chapter_id_fkey` FOREIGN KEY (`chapter_id`) REFERENCES `batch_chapters`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `imported_learning_materials` ADD CONSTRAINT `imported_learning_materials_resource_id_fkey` FOREIGN KEY (`resource_id`) REFERENCES `learning_resources`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `imported_learning_materials` ADD CONSTRAINT `imported_learning_materials_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
