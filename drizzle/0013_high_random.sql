CREATE TABLE `experiment_runs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`experimentDbId` int NOT NULL,
	`sourceType` enum('automl_session','ingested_dataset','hai') NOT NULL,
	`automlSessionId` int,
	`ingestedDatasetId` int,
	`runId` varchar(96),
	`runName` varchar(255),
	`moduleType` enum('TRK25','VoltRuptor','Combined'),
	`algorithm` varchar(128),
	`datasetName` varchar(255),
	`datasetHash` varchar(128),
	`totalSamples` int DEFAULT 0,
	`normalSamples` int DEFAULT 0,
	`anomalySamples` int DEFAULT 0,
	`accuracy` float,
	`precision` float,
	`recall` float,
	`f1Score` float,
	`rocAuc` float,
	`falsePositiveRate` float,
	`metricsJson` text,
	`configJson` text,
	`artifactsJson` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `experiment_runs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `experiments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`experimentId` varchar(96) NOT NULL,
	`title` varchar(255) NOT NULL,
	`description` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `experiments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `experiment_runs` ADD CONSTRAINT `experiment_runs_experimentDbId_experiments_id_fk` FOREIGN KEY (`experimentDbId`) REFERENCES `experiments`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `experiment_runs` ADD CONSTRAINT `experiment_runs_automlSessionId_automl_sessions_id_fk` FOREIGN KEY (`automlSessionId`) REFERENCES `automl_sessions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `experiment_runs` ADD CONSTRAINT `experiment_runs_ingestedDatasetId_ingested_datasets_id_fk` FOREIGN KEY (`ingestedDatasetId`) REFERENCES `ingested_datasets`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `experiment_runs` ADD CONSTRAINT `experiment_runs_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `experiments` ADD CONSTRAINT `experiments_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;