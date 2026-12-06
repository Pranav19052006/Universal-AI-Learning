-- CreateTable: additive lecture playback & synchronized study timer table (no destructive changes)
CREATE TABLE `lecture_study_sessions` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `resource_id` VARCHAR(36) NOT NULL,
    `lecture_title` VARCHAR(200) NOT NULL,
    `total_duration_seconds` INTEGER NOT NULL DEFAULT 0,
    `start_position_seconds` INTEGER NOT NULL DEFAULT 0,
    `last_position_seconds` INTEGER NOT NULL DEFAULT 0,
    `selected_timer_seconds` INTEGER NOT NULL DEFAULT 0,
    `remaining_timer_seconds` INTEGER NOT NULL DEFAULT 0,
    `actual_study_seconds` INTEGER NOT NULL DEFAULT 0,
    `status` VARCHAR(20) NOT NULL DEFAULT 'RUNNING',
    `lecture_completed` BOOLEAN NOT NULL DEFAULT false,
    `started_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `ended_at` DATETIME(3) NULL,
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `lecture_study_sessions_user_id_resource_id_updated_at_idx`(`user_id`, `resource_id`, `updated_at`),
    INDEX `lecture_study_sessions_user_id_started_at_idx`(`user_id`, `started_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `lecture_study_sessions` ADD CONSTRAINT `lecture_study_sessions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lecture_study_sessions` ADD CONSTRAINT `lecture_study_sessions_resource_id_fkey` FOREIGN KEY (`resource_id`) REFERENCES `learning_resources`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
