CREATE TABLE `hermes_facts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`entityName` varchar(128) NOT NULL,
	`factText` text NOT NULL,
	`trustScore` float NOT NULL DEFAULT 0.5,
	`sourceType` varchar(64),
	`sourceReference` varchar(128),
	`extractedAt` timestamp NOT NULL DEFAULT (now()),
	`lastAccessedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `hermes_facts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `hermes_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sessionId` varchar(128) NOT NULL,
	`topic` varchar(255),
	`summary` text,
	`messageCount` int NOT NULL DEFAULT 0,
	`startedAt` timestamp NOT NULL DEFAULT (now()),
	`lastUpdatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `hermes_sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `hermes_sessions_sessionId_unique` UNIQUE(`sessionId`)
);
