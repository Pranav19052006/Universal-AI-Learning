-- Non-destructive additive migration for Daily AI Motivational Quotes (Hindi + English)
CREATE TABLE `daily_motivational_quotes` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `date_key` VARCHAR(10) NOT NULL,
    `quote_en` TEXT NOT NULL,
    `quote_hi` TEXT NOT NULL,
    `author_or_source` VARCHAR(140) NOT NULL,
    `is_saved` BOOLEAN NOT NULL DEFAULT false,
    `is_ai_generated` BOOLEAN NOT NULL DEFAULT false,
    `provider_used` VARCHAR(24) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `daily_motivational_quotes_user_id_date_key_created_at_idx`(`user_id`, `date_key`, `created_at`),
    INDEX `daily_motivational_quotes_user_id_is_saved_created_at_idx`(`user_id`, `is_saved`, `created_at`),
    PRIMARY KEY (`id`),
    CONSTRAINT `daily_motivational_quotes_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
