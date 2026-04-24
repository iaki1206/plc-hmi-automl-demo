CREATE TABLE `research_notes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title` varchar(255) NOT NULL,
	`content` text NOT NULL,
	`sourceType` enum('log','alert','analysis','manual','attack') NOT NULL,
	`sourceId` varchar(255),
	`metadata` json,
	`tags` varchar(512),
	`isPinned` boolean NOT NULL DEFAULT false,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `research_notes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `automl_sessions` ADD `dataOrigin` enum('lab','live') DEFAULT 'live' NOT NULL;--> statement-breakpoint
ALTER TABLE `automl_sessions` ADD `experimentId` varchar(96);--> statement-breakpoint
ALTER TABLE `automl_sessions` ADD `runId` varchar(96);--> statement-breakpoint
ALTER TABLE `automl_sessions` ADD `runName` varchar(255);--> statement-breakpoint
ALTER TABLE `automl_sessions` ADD `datasetId` int;--> statement-breakpoint
ALTER TABLE `automl_sessions` ADD `datasetName` varchar(255);--> statement-breakpoint
ALTER TABLE `automl_sessions` ADD `datasetHash` varchar(128);--> statement-breakpoint
ALTER TABLE `automl_sessions` ADD `metricsJson` text;--> statement-breakpoint
ALTER TABLE `automl_sessions` ADD `codeVersion` varchar(64);--> statement-breakpoint
ALTER TABLE `automl_sessions` ADD `configJson` text;--> statement-breakpoint
ALTER TABLE `automl_sessions` ADD `artifactsJson` text;--> statement-breakpoint
ALTER TABLE `automl_sessions` ADD `notes` text;--> statement-breakpoint
ALTER TABLE `automl_sessions` ADD `tags` text;--> statement-breakpoint
ALTER TABLE `research_notes` ADD CONSTRAINT `research_notes_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `automl_sessions` ADD CONSTRAINT `automl_sessions_datasetId_datasets_id_fk` FOREIGN KEY (`datasetId`) REFERENCES `datasets`(`id`) ON DELETE no action ON UPDATE no action;