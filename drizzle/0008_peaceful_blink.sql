CREATE TABLE `hai_attack_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`datasetId` int NOT NULL,
	`attackIndex` int NOT NULL,
	`startTime` timestamp NOT NULL,
	`endTime` timestamp NOT NULL,
	`durationSeconds` int NOT NULL,
	`affectedProcess` varchar(20) NOT NULL,
	`attackP1` boolean NOT NULL DEFAULT false,
	`attackP2` boolean NOT NULL DEFAULT false,
	`attackP3` boolean NOT NULL DEFAULT false,
	`severity` enum('Low','Medium','High','Critical') NOT NULL DEFAULT 'High',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `hai_attack_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `hai_datasets` (
	`id` int AUTO_INCREMENT NOT NULL,
	`filename` varchar(255) NOT NULL,
	`fileType` enum('train','test') NOT NULL,
	`version` varchar(50) NOT NULL DEFAULT '21.03',
	`totalRows` int NOT NULL,
	`normalRows` int NOT NULL,
	`attackRows` int NOT NULL,
	`attackCount` int NOT NULL DEFAULT 0,
	`startTime` timestamp,
	`endTime` timestamp,
	`sensorCount` int NOT NULL DEFAULT 79,
	`processes` varchar(100) NOT NULL DEFAULT 'P1,P2,P3,P4',
	`uploadedAt` timestamp NOT NULL DEFAULT (now()),
	`uploadedBy` int,
	CONSTRAINT `hai_datasets_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `hai_sensor_readings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`datasetId` int NOT NULL,
	`timestamp` timestamp NOT NULL,
	`p1Pressure` float,
	`p1Temperature` float,
	`p1FlowRate` float,
	`p2Rpm` float,
	`p2Vibration` float,
	`p3Level` float,
	`p3Flow` float,
	`p4HilLoad` float,
	`p4StLoad` float,
	`isAttack` boolean NOT NULL DEFAULT false,
	`attackP1` boolean NOT NULL DEFAULT false,
	`attackP2` boolean NOT NULL DEFAULT false,
	`attackP3` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `hai_sensor_readings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `hai_attack_events` ADD CONSTRAINT `hai_attack_events_datasetId_hai_datasets_id_fk` FOREIGN KEY (`datasetId`) REFERENCES `hai_datasets`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `hai_datasets` ADD CONSTRAINT `hai_datasets_uploadedBy_users_id_fk` FOREIGN KEY (`uploadedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `hai_sensor_readings` ADD CONSTRAINT `hai_sensor_readings_datasetId_hai_datasets_id_fk` FOREIGN KEY (`datasetId`) REFERENCES `hai_datasets`(`id`) ON DELETE cascade ON UPDATE no action;