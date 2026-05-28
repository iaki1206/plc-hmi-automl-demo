CREATE TABLE `ml_experiment_runs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`experimentId` int NOT NULL,
	`runNumber` int NOT NULL,
	`algorithm` varchar(128) NOT NULL,
	`hyperparams` json,
	`dataSources` json,
	`tp` int,
	`fp` int,
	`tn` int,
	`fn` int,
	`accuracy` float,
	`precision` float,
	`recall` float,
	`f1Score` float,
	`rocAuc` float,
	`falsePositiveRate` float,
	`durationSeconds` int,
	`featureImportance` json,
	`notes` text,
	`sessionId` int,
	`status` enum('running','completed','failed') NOT NULL DEFAULT 'running',
	`startedAt` timestamp NOT NULL DEFAULT (now()),
	`completedAt` timestamp,
	CONSTRAINT `ml_experiment_runs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `ml_experiments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`datasetTag` varchar(128),
	`notes` text,
	`configSnapshot` json,
	`status` enum('active','completed','archived') NOT NULL DEFAULT 'active',
	`runCount` int NOT NULL DEFAULT 0,
	`bestF1` float,
	`bestAuc` float,
	`bestAccuracy` float,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `ml_experiments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `ml_experiment_runs` ADD CONSTRAINT `ml_experiment_runs_experimentId_ml_experiments_id_fk` FOREIGN KEY (`experimentId`) REFERENCES `ml_experiments`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ml_experiments` ADD CONSTRAINT `ml_experiments_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;