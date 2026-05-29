ALTER TABLE `experiments` DROP FOREIGN KEY `experiments_datasetId_datasets_id_fk`;
--> statement-breakpoint
ALTER TABLE `experiments` DROP COLUMN `datasetId`;--> statement-breakpoint
ALTER TABLE `experiments` DROP COLUMN `trk25Config`;--> statement-breakpoint
ALTER TABLE `experiments` DROP COLUMN `hyperparameters`;--> statement-breakpoint
ALTER TABLE `experiments` DROP COLUMN `splitData`;--> statement-breakpoint
ALTER TABLE `experiments` DROP COLUMN `modelVersion`;--> statement-breakpoint
ALTER TABLE `experiments` DROP COLUMN `trk25Version`;--> statement-breakpoint
ALTER TABLE `experiments` DROP COLUMN `appVersion`;--> statement-breakpoint
ALTER TABLE `experiments` DROP COLUMN `lastRunAt`;