ALTER TABLE `purge_policies` DROP INDEX `purge_policies_datasetType_unique`;--> statement-breakpoint
ALTER TABLE `incidents` ADD `pcapHash` varchar(128);--> statement-breakpoint
ALTER TABLE `ingested_datasets` ADD `fileHash` varchar(128);--> statement-breakpoint
ALTER TABLE `purge_policies` ADD `datasetId` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `purge_policies` ADD CONSTRAINT `purge_policies_datasetType_datasetId_unique` UNIQUE(`datasetType`,`datasetId`);