CREATE TABLE `device_threshold_overrides` (
	`deviceId` varchar(64) NOT NULL,
	`threshold` float NOT NULL,
	`reason` text,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`updatedBy` int,
	CONSTRAINT `device_threshold_overrides_deviceId` PRIMARY KEY(`deviceId`)
);
--> statement-breakpoint
CREATE TABLE `system_settings` (
	`key` varchar(128) NOT NULL,
	`value` text NOT NULL,
	`description` text,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`updatedBy` int,
	CONSTRAINT `system_settings_key` PRIMARY KEY(`key`)
);
--> statement-breakpoint
ALTER TABLE `ingested_datasets` MODIFY COLUMN `fileType` enum('pcap','csv','json','pdf') NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `auditPin` varchar(6);--> statement-breakpoint
ALTER TABLE `device_threshold_overrides` ADD CONSTRAINT `device_threshold_overrides_updatedBy_users_id_fk` FOREIGN KEY (`updatedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `system_settings` ADD CONSTRAINT `system_settings_updatedBy_users_id_fk` FOREIGN KEY (`updatedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;