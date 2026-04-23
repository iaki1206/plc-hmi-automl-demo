CREATE TABLE `datasets` (
	`id` int AUTO_INCREMENT NOT NULL,
	`datasetType` varchar(50) NOT NULL,
	`filename` varchar(255) NOT NULL,
	`totalSamples` int NOT NULL,
	`normalSamples` int NOT NULL,
	`attackSamples` int NOT NULL,
	`classDistribution` text,
	`features` text,
	`labels` text,
	`uploadedAt` timestamp NOT NULL DEFAULT (now()),
	`uploadedBy` int,
	CONSTRAINT `datasets_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `datasets` ADD CONSTRAINT `datasets_uploadedBy_users_id_fk` FOREIGN KEY (`uploadedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;