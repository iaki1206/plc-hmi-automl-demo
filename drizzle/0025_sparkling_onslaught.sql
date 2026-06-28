CREATE TABLE `audit_trail` (
	`id` int AUTO_INCREMENT NOT NULL,
	`action` varchar(255),
	CONSTRAINT `audit_trail_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `intent_correlations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`unifiedIntentId` varchar(36) NOT NULL,
	`type` enum('TEMPORAL','CAUSAL','TOPOLOGICAL','SEMANTIC') NOT NULL,
	`score` float NOT NULL,
	`explanation` text NOT NULL,
	`involvedModules` json NOT NULL,
	`temporalGapMs` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `intent_correlations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `intent_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`module` enum('traffic','asset','user','model','safety') NOT NULL,
	`intent` varchar(64) NOT NULL,
	`confidence` float NOT NULL,
	`evidence` json NOT NULL,
	`explanation` text NOT NULL,
	`tier` enum('rule','ml','hybrid','manual') NOT NULL,
	`engineVersion` varchar(32) NOT NULL,
	`contextSnapshot` json,
	`intentTimestamp` bigint NOT NULL,
	`intentId` varchar(36) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `intent_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `unified_intents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`unifiedIntentId` varchar(36) NOT NULL,
	`windowStartMs` bigint NOT NULL,
	`windowEndMs` bigint NOT NULL,
	`intents` json NOT NULL,
	`correlations` json NOT NULL,
	`unifiedRiskScore` float NOT NULL,
	`unifiedIntent` enum('BENIGN','SUSPICIOUS','MALICIOUS','CRITICAL') NOT NULL,
	`recommendedActions` json,
	`hermesPrompt` text,
	`operatorSummary` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `unified_intents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `intent_corr_unified_idx` ON `intent_correlations` (`unifiedIntentId`);--> statement-breakpoint
CREATE INDEX `intent_corr_type_idx` ON `intent_correlations` (`type`,`score`);--> statement-breakpoint
CREATE INDEX `intent_logs_module_idx` ON `intent_logs` (`module`,`createdAt`);--> statement-breakpoint
CREATE INDEX `intent_logs_intent_idx` ON `intent_logs` (`intent`,`createdAt`);--> statement-breakpoint
CREATE INDEX `intent_logs_ts_idx` ON `intent_logs` (`intentTimestamp`);--> statement-breakpoint
CREATE INDEX `unified_intents_risk_idx` ON `unified_intents` (`unifiedRiskScore`);--> statement-breakpoint
CREATE INDEX `unified_intents_window_idx` ON `unified_intents` (`windowStartMs`,`windowEndMs`);--> statement-breakpoint
CREATE INDEX `unified_intents_label_idx` ON `unified_intents` (`unifiedIntent`,`createdAt`);