-- CreateTable
CREATE TABLE `study_lecture_completions` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `resource_id` VARCHAR(36) NULL,
    `title` VARCHAR(200) NOT NULL,
    `subject_name` VARCHAR(120) NOT NULL DEFAULT 'General',
    `topic_title` VARCHAR(200) NOT NULL,
    `source_url` VARCHAR(1000) NULL,
    `minutes` INTEGER NOT NULL DEFAULT 45,
    `completed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `study_lecture_completions_user_id_completed_at_idx`(`user_id`, `completed_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `study_mistake_notes` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `topic_title` VARCHAR(200) NOT NULL,
    `subject_name` VARCHAR(120) NOT NULL DEFAULT 'General',
    `prompt` TEXT NOT NULL,
    `your_answer` VARCHAR(500) NOT NULL,
    `correct_answer` VARCHAR(500) NOT NULL,
    `explanation` TEXT NULL,
    `reviewed` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    INDEX `study_mistake_notes_user_id_reviewed_created_at_idx`(`user_id`, `reviewed`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `study_weekly_test_records` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `title` VARCHAR(220) NOT NULL,
    `week_start_date` VARCHAR(10) NOT NULL,
    `topics_tested_json` JSON NOT NULL,
    `weak_topics_json` JSON NOT NULL,
    `total_questions` INTEGER NOT NULL,
    `correct_count` INTEGER NOT NULL,
    `accuracy_percent` INTEGER NOT NULL,
    `taken_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `study_weekly_test_records_user_id_taken_at_idx`(`user_id`, `taken_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `study_lecture_completions` ADD CONSTRAINT `study_lecture_completions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `study_mistake_notes` ADD CONSTRAINT `study_mistake_notes_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `study_weekly_test_records` ADD CONSTRAINT `study_weekly_test_records_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
