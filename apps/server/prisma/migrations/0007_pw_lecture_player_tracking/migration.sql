-- Non-destructive additive migration for PW Batch Lecture player & per-lecture tracking
ALTER TABLE `batch_lecture_links`
    ADD COLUMN `resource_id` VARCHAR(36) NULL,
    ADD COLUMN `teacher_name` VARCHAR(120) NULL,
    ADD COLUMN `last_position_seconds` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `watched_seconds` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `questions_attempted` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `progress_mode` VARCHAR(20) NOT NULL DEFAULT 'ESTIMATED';

CREATE INDEX `batch_lecture_links_resource_id_idx` ON `batch_lecture_links`(`resource_id`);

ALTER TABLE `batch_lecture_links`
    ADD CONSTRAINT `batch_lecture_links_resource_id_fkey`
    FOREIGN KEY (`resource_id`) REFERENCES `learning_resources`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;
