ALTER TABLE `traffic_logs` DROP INDEX `traffic_logs_ips_idx`;--> statement-breakpoint
ALTER TABLE `traffic_logs` DROP INDEX `traffic_logs_anomaly_idx`;--> statement-breakpoint
CREATE INDEX `traffic_logs_ips_idx` ON `traffic_logs` (`sourceIp`,`destinationIp`,`timestamp`);--> statement-breakpoint
CREATE INDEX `traffic_logs_anomaly_idx` ON `traffic_logs` (`isAnomaly`,`timestamp`);