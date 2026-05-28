CREATE TABLE `compliance_reports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`standard` varchar(50) NOT NULL,
	`overallScore` int NOT NULL,
	`tier` varchar(50),
	`controlsJson` text,
	`summary` text,
	`generatedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `compliance_reports_id` PRIMARY KEY(`id`),
	CONSTRAINT `compliance_standard_ts_idx` UNIQUE(`standard`,`generatedAt`)
);
--> statement-breakpoint
ALTER TABLE `experiment_runs` MODIFY COLUMN `sourceType` varchar(50) NOT NULL;--> statement-breakpoint
ALTER TABLE `traffic_logs` MODIFY COLUMN `functionCode` varchar(100);--> statement-breakpoint
ALTER TABLE `assets` ADD `securityZone` varchar(100);--> statement-breakpoint
ALTER TABLE `assets` ADD `conduit` varchar(100);--> statement-breakpoint
ALTER TABLE `experiments` ADD `datasetId` int;--> statement-breakpoint
ALTER TABLE `experiments` ADD `trk25Config` text;--> statement-breakpoint
ALTER TABLE `experiments` ADD `hyperparameters` text;--> statement-breakpoint
ALTER TABLE `experiments` ADD `splitData` text;--> statement-breakpoint
ALTER TABLE `experiments` ADD `modelVersion` varchar(50);--> statement-breakpoint
ALTER TABLE `experiments` ADD `trk25Version` varchar(50);--> statement-breakpoint
ALTER TABLE `experiments` ADD `appVersion` varchar(50);--> statement-breakpoint
ALTER TABLE `experiments` ADD `lastRunAt` timestamp;--> statement-breakpoint
ALTER TABLE `ot_topology_nodes` ADD `securityZone` varchar(100);--> statement-breakpoint
ALTER TABLE `ot_topology_nodes` ADD `conduit` varchar(100);--> statement-breakpoint
ALTER TABLE `experiments` ADD CONSTRAINT `experiments_experimentId_unique` UNIQUE(`experimentId`);--> statement-breakpoint
ALTER TABLE `ot_probe_readings` ADD CONSTRAINT `ot_probe_time_idx` UNIQUE(`collectedAt`,`id`);--> statement-breakpoint
ALTER TABLE `ot_probe_readings` ADD CONSTRAINT `ot_probe_device_idx` UNIQUE(`device`,`collectedAt`);--> statement-breakpoint
ALTER TABLE `traffic_logs` ADD CONSTRAINT `traffic_logs_timestamp_idx` UNIQUE(`timestamp`,`id`);--> statement-breakpoint
ALTER TABLE `traffic_logs` ADD CONSTRAINT `traffic_logs_ips_idx` UNIQUE(`sourceIp`,`destinationIp`,`timestamp`);--> statement-breakpoint
ALTER TABLE `traffic_logs` ADD CONSTRAINT `traffic_logs_anomaly_idx` UNIQUE(`isAnomaly`,`timestamp`);--> statement-breakpoint
ALTER TABLE `trk25_features` ADD CONSTRAINT `trk25_time_idx` UNIQUE(`timestamp`,`id`);--> statement-breakpoint
ALTER TABLE `trk25_features` ADD CONSTRAINT `trk25_session_idx` UNIQUE(`sessionId`,`timestamp`);--> statement-breakpoint
ALTER TABLE `experiments` ADD CONSTRAINT `experiments_datasetId_datasets_id_fk` FOREIGN KEY (`datasetId`) REFERENCES `datasets`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `experiments` DROP COLUMN `version`;