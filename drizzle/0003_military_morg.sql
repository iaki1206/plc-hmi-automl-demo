CREATE TABLE `baseline_metrics` (
	`id` int AUTO_INCREMENT NOT NULL,
	`metricType` enum('Anomaly Score','Throughput','Packet Rate','Latency','Protocol Distribution') NOT NULL,
	`timeWindow` enum('Hourly','Daily','Weekly','Monthly') NOT NULL,
	`timestamp` timestamp NOT NULL,
	`avgValue` float,
	`minValue` float,
	`maxValue` float,
	`stdDev` float,
	`sampleCount` int DEFAULT 0,
	`protocolBreakdown` json,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `baseline_metrics_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `threshold_settings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`moduleType` enum('TRK25','VoltRuptor') NOT NULL,
	`featureName` varchar(255) NOT NULL,
	`warningThreshold` float,
	`criticalThreshold` float,
	`sensitivity` enum('Low','Medium','High','Custom') NOT NULL DEFAULT 'Medium',
	`enabled` boolean NOT NULL DEFAULT true,
	`generateAlert` boolean NOT NULL DEFAULT true,
	`alertPriority` enum('Low','Medium','High','Critical') NOT NULL DEFAULT 'Medium',
	`description` text,
	`lastModifiedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `threshold_settings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `threshold_settings` ADD CONSTRAINT `threshold_settings_lastModifiedBy_users_id_fk` FOREIGN KEY (`lastModifiedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;