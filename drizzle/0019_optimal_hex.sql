CREATE TABLE `safe_scan_devices` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sessionId` int NOT NULL,
	`ip` varchar(45) NOT NULL,
	`hostname` varchar(255),
	`mac` varchar(17),
	`reachable` boolean NOT NULL DEFAULT false,
	`rttMs` int,
	`netbiosName` varchar(64),
	`ttl` int,
	`method` varchar(32) NOT NULL,
	`riskScore` enum('Low','Medium','High','Critical') NOT NULL DEFAULT 'Low',
	`riskReason` text,
	`discoveredAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `safe_scan_devices_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `safe_scan_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`target` varchar(64) NOT NULL,
	`method` varchar(32) NOT NULL,
	`intensity` varchar(16) NOT NULL,
	`delayMs` int NOT NULL DEFAULT 300,
	`totalHosts` int NOT NULL DEFAULT 0,
	`reachableHosts` int NOT NULL DEFAULT 0,
	`arpEntryCount` int NOT NULL DEFAULT 0,
	`tracerouteHopCount` int NOT NULL DEFAULT 0,
	`durationMs` int NOT NULL DEFAULT 0,
	`startedAt` timestamp NOT NULL DEFAULT (now()),
	`finishedAt` timestamp,
	`createdBy` int,
	CONSTRAINT `safe_scan_sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `scan_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`cidr` varchar(64) NOT NULL,
	`portProfile` varchar(32) NOT NULL,
	`status` enum('running','completed','failed') NOT NULL DEFAULT 'running',
	`deviceCount` int NOT NULL DEFAULT 0,
	`startedAt` timestamp NOT NULL DEFAULT (now()),
	`finishedAt` timestamp,
	`errorMessage` text,
	`createdBy` int,
	CONSTRAINT `scan_sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `scanned_devices` (
	`id` int AUTO_INCREMENT NOT NULL,
	`scanSessionId` int NOT NULL,
	`ipAddress` varchar(45) NOT NULL,
	`macAddress` varchar(17),
	`hostname` varchar(255),
	`osName` varchar(255),
	`osAccuracy` int,
	`vendor` varchar(255),
	`firmware` varchar(255),
	`openPorts` json,
	`deviceType` varchar(64),
	`zone` enum('IT','OT','DMZ','Unknown') NOT NULL DEFAULT 'Unknown',
	`firstSeen` timestamp NOT NULL DEFAULT (now()),
	`lastSeen` timestamp NOT NULL DEFAULT (now()),
	`seenCount` int NOT NULL DEFAULT 1,
	`notes` text,
	CONSTRAINT `scanned_devices_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `safe_scan_devices` ADD CONSTRAINT `safe_scan_devices_sessionId_safe_scan_sessions_id_fk` FOREIGN KEY (`sessionId`) REFERENCES `safe_scan_sessions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `safe_scan_sessions` ADD CONSTRAINT `safe_scan_sessions_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `scan_sessions` ADD CONSTRAINT `scan_sessions_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `scanned_devices` ADD CONSTRAINT `scanned_devices_scanSessionId_scan_sessions_id_fk` FOREIGN KEY (`scanSessionId`) REFERENCES `scan_sessions`(`id`) ON DELETE no action ON UPDATE no action;