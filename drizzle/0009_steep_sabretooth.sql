CREATE TABLE `ingested_datasets` (
	`id` int AUTO_INCREMENT NOT NULL,
	`filename` varchar(255) NOT NULL,
	`fileType` enum('pcap','csv','json') NOT NULL,
	`fileSizeBytes` int NOT NULL,
	`s3Key` varchar(512),
	`s3Url` varchar(1024),
	`status` enum('uploading','parsing','ready','training','error') NOT NULL DEFAULT 'uploading',
	`errorMessage` text,
	`totalRows` int NOT NULL DEFAULT 0,
	`attackRows` int NOT NULL DEFAULT 0,
	`normalRows` int NOT NULL DEFAULT 0,
	`protocols` varchar(512),
	`sourceIps` varchar(1024),
	`destIps` varchar(1024),
	`captureStart` timestamp,
	`captureEnd` timestamp,
	`syncedToTraffic` boolean NOT NULL DEFAULT false,
	`syncedToBaseline` boolean NOT NULL DEFAULT false,
	`syncedToIncidents` boolean NOT NULL DEFAULT false,
	`syncedToAutoml` boolean NOT NULL DEFAULT false,
	`uploadedBy` int,
	`uploadedAt` timestamp NOT NULL DEFAULT (now()),
	`parsedAt` timestamp,
	CONSTRAINT `ingested_datasets_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `ingested_records` (
	`id` int AUTO_INCREMENT NOT NULL,
	`datasetId` int NOT NULL,
	`timestamp` timestamp,
	`srcIp` varchar(45),
	`dstIp` varchar(45),
	`srcPort` int,
	`dstPort` int,
	`protocol` varchar(50),
	`frameLength` int,
	`payloadEntropy` float,
	`packetRate` float,
	`byteRate` float,
	`iatMean` float,
	`iatStd` float,
	`burstRate` float,
	`modbusFunc` int,
	`modbusRegister` int,
	`anomalyScore` float,
	`isAttack` boolean NOT NULL DEFAULT false,
	`attackType` varchar(100),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `ingested_records_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `ingested_datasets` ADD CONSTRAINT `ingested_datasets_uploadedBy_users_id_fk` FOREIGN KEY (`uploadedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ingested_records` ADD CONSTRAINT `ingested_records_datasetId_ingested_datasets_id_fk` FOREIGN KEY (`datasetId`) REFERENCES `ingested_datasets`(`id`) ON DELETE cascade ON UPDATE no action;