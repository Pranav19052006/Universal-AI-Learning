-- AlterTable: add MCQ_MULTI & configurable quiz fields safely without dropping data
ALTER TABLE `generated_quizzes`
    MODIFY COLUMN `question_type` ENUM('MCQ_SINGLE', 'MCQ_MULTI', 'TRUE_FALSE', 'FILL_BLANK', 'SHORT_ANSWER', 'DESCRIPTIVE', 'NUMERICAL', 'CODING', 'ASSERTION_REASON', 'MIXED') NOT NULL DEFAULT 'MCQ_SINGLE',
    ADD COLUMN `subject_name` VARCHAR(120) NULL,
    ADD COLUMN `chapter_title` VARCHAR(180) NULL,
    ADD COLUMN `time_limit_minutes` INTEGER NOT NULL DEFAULT 15,
    ADD COLUMN `positive_marks` DECIMAL(5, 2) NOT NULL DEFAULT 4.00,
    ADD COLUMN `negative_marks` DECIMAL(5, 2) NOT NULL DEFAULT 1.00;

-- AlterTable: add MCQ_MULTI to generated_questions
ALTER TABLE `generated_questions`
    MODIFY COLUMN `question_type` ENUM('MCQ_SINGLE', 'MCQ_MULTI', 'TRUE_FALSE', 'FILL_BLANK', 'SHORT_ANSWER', 'DESCRIPTIVE', 'NUMERICAL', 'CODING', 'ASSERTION_REASON', 'MIXED') NOT NULL;

-- CreateTable
CREATE TABLE `document_export_history` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `source_id` VARCHAR(64) NULL,
    `export_type` VARCHAR(60) NOT NULL,
    `format` VARCHAR(16) NOT NULL,
    `title` VARCHAR(220) NOT NULL,
    `chapter_title` VARCHAR(180) NULL,
    `subject_name` VARCHAR(120) NULL,
    `layout_mode` VARCHAR(20) NOT NULL DEFAULT 'DETAILED',
    `page_orientation` VARCHAR(20) NOT NULL DEFAULT 'PORTRAIT',
    `file_size_bytes` INTEGER NOT NULL DEFAULT 0,
    `config_json` JSON NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `document_export_history_user_id_created_at_idx`(`user_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `document_export_history` ADD CONSTRAINT `document_export_history_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
