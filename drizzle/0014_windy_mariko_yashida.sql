CREATE TABLE `purge_policies` (
	`id` int AUTO_INCREMENT NOT NULL,
	`datasetType` enum('traffic_logs','incident_logs','ingested_records','automl_sessions','experiment_runs') NOT NULL,
	`enabled` boolean NOT NULL DEFAULT true,
	`retentionDays` int NOT NULL DEFAULT 30,
	`maxRecordsEnabled` boolean NOT NULL DEFAULT false,
	`maxRecords` int NOT NULL DEFAULT 0,
	`updatedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `purge_policies_id` PRIMARY KEY(`id`),
	CONSTRAINT `purge_policies_datasetType_unique` UNIQUE(`datasetType`)
);
--> statement-breakpoint
ALTER TABLE `purge_policies` ADD CONSTRAINT `purge_policies_updatedBy_users_id_fk` FOREIGN KEY (`updatedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;