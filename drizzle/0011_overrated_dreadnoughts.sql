CREATE TABLE `threat_intelligence` (
	`id` int AUTO_INCREMENT NOT NULL,
	`source` varchar(100) NOT NULL,
	`title` varchar(500) NOT NULL,
	`description` text NOT NULL,
	`cveId` varchar(50),
	`severity` enum('Low','Medium','High','Critical','Unknown') NOT NULL DEFAULT 'Unknown',
	`publishedAt` timestamp NOT NULL,
	`url` varchar(500),
	`isRead` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `threat_intelligence_id` PRIMARY KEY(`id`)
);
