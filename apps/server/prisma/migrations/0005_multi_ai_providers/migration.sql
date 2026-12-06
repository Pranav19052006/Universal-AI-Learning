-- AlterTable: multi-AI provider preference on user_settings and provider/cost tracking on ai_usage_logs
ALTER TABLE `user_settings`
    ADD COLUMN `active_ai_provider` VARCHAR(24) NOT NULL DEFAULT 'gemini',
    ADD COLUMN `active_ai_model` VARCHAR(80) NULL;

ALTER TABLE `ai_usage_logs`
    ADD COLUMN `provider` VARCHAR(24) NOT NULL DEFAULT 'gemini',
    ADD COLUMN `estimated_cost_usd` DECIMAL(12, 6) NOT NULL DEFAULT 0.000000;

CREATE INDEX `ai_usage_logs_user_id_provider_created_at_idx` ON `ai_usage_logs`(`user_id`, `provider`, `created_at`);
