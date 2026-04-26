ALTER TABLE `incidents` ADD COLUMN `pcapHash` varchar(128);
--> statement-breakpoint
ALTER TABLE `ingested_datasets` ADD COLUMN `fileHash` varchar(128);
--> statement-breakpoint
ALTER TABLE `purge_policies` ADD COLUMN `datasetId` int NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE `purge_policies` DROP INDEX `purge_policies_datasetType_unique`;
--> statement-breakpoint
CREATE UNIQUE INDEX `purge_policies_datasetType_datasetId_unique` ON `purge_policies` (`datasetType`,`datasetId`);
