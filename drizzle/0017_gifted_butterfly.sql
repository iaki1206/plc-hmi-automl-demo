CREATE TABLE `ot_probe_readings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`probeId` varchar(128) NOT NULL,
	`probeVersion` varchar(32),
	`device` varchar(255) NOT NULL,
	`register` varchar(64),
	`value` float,
	`protocol` varchar(50),
	`quality` varchar(32),
	`arpTable` json,
	`listeningPorts` json,
	`localAnomalyFlag` boolean NOT NULL DEFAULT false,
	`localAnomalyScore` float,
	`collectedAt` timestamp NOT NULL,
	`receivedAt` timestamp NOT NULL DEFAULT (now()),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `ot_probe_readings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `ot_topology_nodes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ipAddress` varchar(45) NOT NULL,
	`macAddress` varchar(17),
	`hostname` varchar(255),
	`deviceType` varchar(100),
	`vendor` varchar(255),
	`protocol` varchar(100),
	`isAuthorized` boolean NOT NULL DEFAULT false,
	`isActive` boolean NOT NULL DEFAULT true,
	`firstSeen` timestamp NOT NULL DEFAULT (now()),
	`lastSeen` timestamp NOT NULL DEFAULT (now()),
	`riskScore` float DEFAULT 0,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `ot_topology_nodes_id` PRIMARY KEY(`id`)
);
