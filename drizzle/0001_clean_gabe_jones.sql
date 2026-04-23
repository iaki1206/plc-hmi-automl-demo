CREATE TABLE `assets` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL,
	`type` enum('PLC','HMI','SCADA','RTU','IED','Switch','Router','Firewall','Gateway') NOT NULL,
	`manufacturer` varchar(255),
	`model` varchar(255),
	`firmwareVersion` varchar(100),
	`ipAddress` varchar(45) NOT NULL,
	`macAddress` varchar(17),
	`port` int,
	`protocol` varchar(50),
	`location` varchar(255),
	`status` enum('Online','Offline','Maintenance','Unknown') NOT NULL DEFAULT 'Unknown',
	`criticality` enum('Low','Medium','High','Critical') NOT NULL DEFAULT 'Medium',
	`lastSeen` timestamp,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`createdBy` int,
	CONSTRAINT `assets_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `incident_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`incidentId` int NOT NULL,
	`timestamp` timestamp NOT NULL,
	`logType` enum('info','warning','error','success') NOT NULL,
	`message` text NOT NULL,
	`userId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `incident_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `incidents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title` varchar(255) NOT NULL,
	`description` text NOT NULL,
	`type` enum('Unauthorized Access','DoS Attack','MITM Attack','Malicious Code','Configuration Error','Anomaly','Policy Violation','Other') NOT NULL,
	`severity` enum('Low','Medium','High','Critical') NOT NULL,
	`status` enum('Open','Investigating','Mitigated','Resolved','False Positive') NOT NULL DEFAULT 'Open',
	`sourceIp` varchar(45),
	`targetIp` varchar(45),
	`targetAssetId` int,
	`detectionMethod` varchar(100),
	`confidence` float,
	`affectedProtocol` varchar(50),
	`packetCount` int,
	`cpuPeak` float,
	`latencyMs` float,
	`detectedAt` timestamp NOT NULL,
	`resolvedAt` timestamp,
	`assignedTo` int,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `incidents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `model_training` (
	`id` int AUTO_INCREMENT NOT NULL,
	`modelName` varchar(255) NOT NULL,
	`version` varchar(50) NOT NULL,
	`algorithm` varchar(100) NOT NULL,
	`accuracy` float,
	`precision` float,
	`recall` float,
	`f1Score` float,
	`trainingDuration` int,
	`datasetSize` int,
	`status` enum('Training','Completed','Failed') NOT NULL,
	`trainedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `model_training_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `system_config` (
	`id` int AUTO_INCREMENT NOT NULL,
	`configKey` varchar(255) NOT NULL,
	`configValue` text NOT NULL,
	`description` text,
	`updatedBy` int,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `system_config_id` PRIMARY KEY(`id`),
	CONSTRAINT `system_config_configKey_unique` UNIQUE(`configKey`)
);
--> statement-breakpoint
CREATE TABLE `traffic_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`timestamp` timestamp NOT NULL,
	`sourceIp` varchar(45) NOT NULL,
	`destinationIp` varchar(45) NOT NULL,
	`sourcePort` int,
	`destinationPort` int,
	`protocol` varchar(50) NOT NULL,
	`functionCode` varchar(10),
	`registerAddress` int,
	`packetSize` int,
	`isAnomaly` boolean NOT NULL DEFAULT false,
	`anomalyScore` float,
	`relatedIncidentId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `traffic_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `assets` ADD CONSTRAINT `assets_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `incident_logs` ADD CONSTRAINT `incident_logs_incidentId_incidents_id_fk` FOREIGN KEY (`incidentId`) REFERENCES `incidents`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `incident_logs` ADD CONSTRAINT `incident_logs_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `incidents` ADD CONSTRAINT `incidents_targetAssetId_assets_id_fk` FOREIGN KEY (`targetAssetId`) REFERENCES `assets`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `incidents` ADD CONSTRAINT `incidents_assignedTo_users_id_fk` FOREIGN KEY (`assignedTo`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `incidents` ADD CONSTRAINT `incidents_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `model_training` ADD CONSTRAINT `model_training_trainedBy_users_id_fk` FOREIGN KEY (`trainedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `system_config` ADD CONSTRAINT `system_config_updatedBy_users_id_fk` FOREIGN KEY (`updatedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `traffic_logs` ADD CONSTRAINT `traffic_logs_relatedIncidentId_incidents_id_fk` FOREIGN KEY (`relatedIncidentId`) REFERENCES `incidents`(`id`) ON DELETE no action ON UPDATE no action;