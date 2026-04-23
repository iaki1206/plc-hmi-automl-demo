CREATE TABLE `training_provenance` (
	`id` int AUTO_INCREMENT NOT NULL,
	`modelTrainingId` int,
	`sourceType` enum('hai','ingested') NOT NULL,
	`sourceLabel` varchar(255) NOT NULL,
	`rowCount` int NOT NULL DEFAULT 0,
	`attackRows` int NOT NULL DEFAULT 0,
	`ingestedDatasetId` int,
	`trainedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `training_provenance_id` PRIMARY KEY(`id`)
);
