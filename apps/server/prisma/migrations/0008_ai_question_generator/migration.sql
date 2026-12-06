-- Non-destructive additive migration for AI Question Generator, 10 Question Types, and Generation History
ALTER TABLE `questions`
    MODIFY COLUMN `question_type` ENUM(
        'MCQ_SINGLE',
        'MCQ_MULTI',
        'ASSERTION_REASON',
        'NUMERICAL',
        'INTEGER',
        'TRUE_FALSE',
        'MATCH_FOLLOWING',
        'FILL_BLANK',
        'SHORT_ANSWER',
        'LONG_ANSWER',
        'DESCRIPTIVE',
        'CODING',
        'SUBJECTIVE'
    ) NOT NULL DEFAULT 'MCQ_SINGLE',
    ADD COLUMN `custom_exam_name` VARCHAR(160) NULL,
    ADD COLUMN `custom_subject_name` VARCHAR(160) NULL,
    ADD COLUMN `custom_chapter_names_json` JSON NULL,
    ADD COLUMN `custom_topic_name` VARCHAR(200) NULL,
    ADD COLUMN `generation_batch_id` VARCHAR(36) NULL,
    ADD COLUMN `is_flagged_incorrect` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `report_reason` VARCHAR(500) NULL;

ALTER TABLE `incorrect_questions`
    MODIFY COLUMN `source_type` ENUM('MOCK_TEST', 'DPP', 'PYQ', 'AI_PRACTICE') NOT NULL DEFAULT 'MOCK_TEST';

CREATE TABLE `question_generation_batches` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `title` VARCHAR(220) NOT NULL,
    `exam_name` VARCHAR(160) NOT NULL,
    `subject_name` VARCHAR(160) NOT NULL,
    `chapters_json` JSON NULL,
    `topics_json` JSON NULL,
    `difficulty_mode` VARCHAR(24) NOT NULL DEFAULT 'MEDIUM',
    `question_types_json` JSON NULL,
    `source_mode` VARCHAR(32) NOT NULL DEFAULT 'AI_GENERATED',
    `focus_mode` VARCHAR(32) NOT NULL DEFAULT 'GENERAL',
    `resource_id` VARCHAR(36) NULL,
    `question_count` INTEGER NOT NULL DEFAULT 0,
    `question_ids_json` JSON NULL,
    `provider_used` VARCHAR(32) NULL,
    `model_used` VARCHAR(80) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `question_generation_batches_user_id_created_at_idx`(`user_id`, `created_at`),
    PRIMARY KEY (`id`),
    CONSTRAINT `question_generation_batches_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE INDEX `questions_generation_batch_id_idx` ON `questions`(`generation_batch_id`);

ALTER TABLE `questions`
    ADD CONSTRAINT `questions_generation_batch_id_fkey`
    FOREIGN KEY (`generation_batch_id`) REFERENCES `question_generation_batches`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;
