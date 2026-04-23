ALTER TABLE `baseline_metrics` MODIFY COLUMN `avgValue` float NOT NULL;--> statement-breakpoint
ALTER TABLE `baseline_metrics` MODIFY COLUMN `minValue` float NOT NULL;--> statement-breakpoint
ALTER TABLE `baseline_metrics` MODIFY COLUMN `maxValue` float NOT NULL;--> statement-breakpoint
ALTER TABLE `baseline_metrics` MODIFY COLUMN `stdDev` float NOT NULL;--> statement-breakpoint
ALTER TABLE `baseline_metrics` MODIFY COLUMN `sampleCount` int NOT NULL;--> statement-breakpoint
ALTER TABLE `baseline_metrics` ADD `metricName` varchar(255) NOT NULL;--> statement-breakpoint
ALTER TABLE `baseline_metrics` ADD `periodDays` int DEFAULT 7 NOT NULL;--> statement-breakpoint
ALTER TABLE `baseline_metrics` ADD `calculatedAt` timestamp NOT NULL;--> statement-breakpoint
ALTER TABLE `baseline_metrics` DROP COLUMN `metricType`;--> statement-breakpoint
ALTER TABLE `baseline_metrics` DROP COLUMN `timeWindow`;--> statement-breakpoint
ALTER TABLE `baseline_metrics` DROP COLUMN `timestamp`;--> statement-breakpoint
ALTER TABLE `baseline_metrics` DROP COLUMN `protocolBreakdown`;