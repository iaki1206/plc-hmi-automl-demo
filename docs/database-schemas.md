# HermesFlame Database Schema Documentation (HermesFlame 2026a)

This document provides a detailed breakdown of the Drizzle ORM schemas and the resulting MySQL database structure used by the HermesFlame process-aware ICS security platform. The schema design supports asset tracking, real-time telemetry ingestion, incident response orchestration, AutoML model lifecycle management, and compliance auditing.

---

## 1. Authentication and Authorization

### `users`
Backs the user authentication and Role-Based Access Control (RBAC) flow.
*   `id` (`int`, PK, Auto-increment): Surrogate primary key for relational joins.
*   `openId` (`varchar(64)`, Unique): HermesFlame OAuth unique identifier.
*   `name` (`text`): User full name.
*   `email` (`varchar(320)`): Email address.
*   `loginMethod` (`varchar(64)`): Authentication provider method.
*   `role` (`enum('user', 'admin')`): Permissions tier. Defaults to `'user'`.
*   `createdAt` (`timestamp`): Account creation time.
*   `updatedAt` (`timestamp`): Last updated time (auto-updated).
*   `lastSignedIn` (`timestamp`): Timestamp of the last sign-in.

---

## 2. Asset Inventory

### `assets`
Tracks all physical and virtual Industrial Control System (ICS) devices across the Purdue Reference Model hierarchy.
*   `id` (`int`, PK, Auto-increment): Unique asset identifier.
*   `name` (`varchar(255)`): Friendly name (e.g., "SIEMENS S7-1500").
*   `type` (`enum('PLC', 'HMI', 'SCADA', 'RTU', 'IED', 'Switch', 'Router', 'Firewall', 'Gateway')`): Device category.
*   `manufacturer` (`varchar(255)`): Hardware manufacturer (e.g., "Siemens", "Allen-Bradley").
*   `model` (`varchar(255)`): Device model number.
*   `firmwareVersion` (`varchar(100)`): Current installed firmware version.
*   `ipAddress` (`varchar(45)`): IPv4 or IPv6 address.
*   `macAddress` (`varchar(17)`): Hardware MAC address.
*   `port` (`int`): Industrial communication port.
*   `protocol` (`varchar(50)`): Primary protocol (e.g., "Modbus TCP", "PROFINET", "S7Comm").
*   `location` (`varchar(255)`): Physical location (e.g., "Water Dosing Station A").
*   `securityZone` (`varchar(100)`): Security Zone (as defined by IEC 62443).
*   `conduit` (`varchar(100)`): Communication Conduit (as defined by IEC 62443).
*   `status` (`enum('Online', 'Offline', 'Maintenance', 'Unknown')`): Real-time status.
*   `criticality` (`enum('Low', 'Medium', 'High', 'Critical')`): Asset operational criticality.
*   `lastSeen` (`timestamp`): Last heartbeat or packet captured.
*   `notes` (`text`): Engineering notes.
*   `createdAt` / `updatedAt` (`timestamp`): Tracking timestamps.
*   `createdBy` (`int`): Foreign key referencing `users.id`.

---

## 3. Incident Management and Forensics

### `incidents`
Stores security alerts, anomalies, and active attacks flagged by AutoML or rule-based engines.
*   `id` (`int`, PK, Auto-increment): Incident ticket identifier.
*   `title` (`varchar(255)`): Short summary of the threat.
*   `description` (`text`): Detailed telemetry or packet-level narrative.
*   `type` (`enum('Unauthorized Access', 'DoS Attack', 'MITM Attack', 'Malicious Code', 'Configuration Error', 'Anomaly', 'Policy Violation', 'Other')`): Threat classification.
*   `severity` (`enum('Low', 'Medium', 'High', 'Critical')`): Incident severity.
*   `status` (`enum('Open', 'Investigating', 'Mitigated', 'Resolved', 'False Positive')`): Life-cycle status.
*   `sourceIp` / `targetIp` (`varchar(45)`): Attack source and destination network endpoints.
*   `targetAssetId` (`int`): FK referencing the targeted device (`assets.id`).
*   `detectionMethod` (`varchar(100)`): Core engine module (e.g., "AutoML", "Rule-based").
*   `pcapHash` (`varchar(128)`): Checksum of the forensic PCAP payload.
*   `confidence` (`float`): Machine Learning classification confidence (range $0.0$ to $1.0$).
*   `affectedProtocol` (`varchar(50)`): Protocol exploited or used.
*   `packetCount` (`int`): Total malicious or anomalous packet volume.
*   `cpuPeak` (`float`): PLC CPU usage peak during the incident.
*   `latencyMs` (`float`): System latency peak during the incident.
*   `detectedAt` (`timestamp`): Timing of initial anomaly detection.
*   `resolvedAt` (`timestamp`): Timing of mitigation/resolution.
*   `assignedTo` (`int`): FK referencing `users.id` (analyst assigned).
*   `createdBy` / `createdAt` / `updatedAt` (`timestamp`): Tracking timestamps.

### `incident_logs`
Chronological audit trail detailing the lifecycle and manual updates for each ticket.
*   `id` (`int`, PK, Auto-increment)
*   `incidentId` (`int`): FK referencing `incidents.id` (cascaded on deletion).
*   `timestamp` (`timestamp`): Log entry timestamp.
*   `logType` (`enum('info', 'warning', 'error', 'success')`): Log category.
*   `message` (`text`): Detailed description of the action taken.
*   `userId` (`int`): FK referencing `users.id` (who updated it).
*   `createdAt` (`timestamp`)

### `traffic_logs`
High-throughput flow repository storing network metadata for forensic analysis.
*   `id` (`int`, PK, Auto-increment)
*   `timestamp` (`timestamp`): Capture timestamp.
*   `sourceIp` / `destinationIp` (`varchar(45)`)
*   `sourcePort` / `destinationPort` (`int`)
*   `protocol` (`varchar(50)`)
*   `functionCode` (`varchar(100)`): Extracted L7 function code name (e.g., "Write Multiple Registers").
*   `registerAddress` (`int`): Explored or modified register address.
*   `packetSize` (`int`): Frame size in bytes.
*   `isAnomaly` (`boolean`): Set to `true` if flagged as an anomaly.
*   `anomalyScore` (`float`): Anomaly score generated by inference.
*   `relatedIncidentId` (`int`): FK referencing `incidents.id`.
*   *Indexes*:
    *   `traffic_logs_timestamp_idx` (Unique index on `timestamp`, `id`)
    *   `traffic_logs_ips_idx` (Unique index on `sourceIp`, `destinationIp`, `timestamp`)
    *   `traffic_logs_anomaly_idx` (Unique index on `isAnomaly`, `timestamp`)

---

## 4. Telemetry and Feature Engineering

### `trk25_features`
Stores the engineered 25-dimensional feature vector extracted by the **TRK25** module per packet/connection.
*   `id` (`int`, PK, Auto-increment)
*   `sessionId` (`varchar(64)`): Identifier grouping packets of the same flow.
*   `timestamp` (`timestamp`): Feature extraction timing.
*   **Network Layer Features (1-10):**
    *   `srcIp` / `dstIp` (`varchar(45)`)
    *   `srcPort` / `dstPort` (`int`)
    *   `protocol` (`varchar(20)`)
    *   `packetLength` (`int`)
    *   `ttl` (`int`)
    *   `tcpFlags` (`varchar(20)`)
    *   `windowSize` (`int`)
    *   `seqDelta` (`bigint` mapped to numeric)
*   **Flow Features (11-18):**
    *   `ackDelta` (`bigint` mapped to numeric)
    *   `interArrivalTime` (`float`)
    *   `packetRate` (`float`)
    *   `byteRate` (`float`)
    *   `connectionDuration` (`float`)
    *   `payloadEntropy` (`float`)
    *   `functionCode` (`int`): Raw protocol function code.
    *   `registerAddress` (`int`)
*   **Statistical and Behavioral Features (19-25):**
    *   `registerValue` (`int`)
    *   `requestResponseRatio` (`float`)
    *   `uniqueDestinations` (`int`)
    *   `uniqueSources` (`int`)
    *   `multicastRatio` (`float`)
    *   `broadcastRatio` (`float`)
    *   `anomalyScore` (`float`)
*   **Classification Outputs:**
    *   `isAnomaly` (`boolean`): Ground-truth or predicted label.
    *   `anomalyType` (`varchar(100)`)
    *   `confidence` (`float`)
    *   `createdAt` (`timestamp`)
*   *Indexes*:
    *   `trk25_time_idx` (Unique index on `timestamp`, `id`)
    *   `trk25_session_idx` (Unique index on `sessionId`, `timestamp`)

### `voltruptor_events`
Monitors SCADA/PLC control commands specifically to detect malicious setpoint overrides or voltage manipulation attacks.
*   `id` (`int`, PK, Auto-increment)
*   `sessionId` (`varchar(64)`)
*   `timestamp` (`timestamp`)
*   `targetAssetId` (`int`): FK referencing `assets.id`.
*   `targetIp` (`varchar(45)`)
*   `targetProtocol` (`varchar(50)`)
*   `commandType` (`enum('Read Coil', 'Read Register', 'Write Coil', 'Write Register', 'Write Multiple', 'Diagnostic', 'Emergency Stop', 'Restart', 'Unknown')`): Command payload type.
*   `functionCode` (`int`)
*   `registerAddress` (`int`)
*   `previousValue` (`float`): Pre-command value.
*   `newValue` (`float`): Commanded value.
*   `valueChangeRate` (`float`): Delta rate of setpoint transition.
*   `attackType` (`enum('Voltage Manipulation', 'Setpoint Tampering', 'Command Injection', 'Response Spoofing', 'Emergency Stop Abuse', 'Register Overflow', 'Timing Attack', 'Replay Attack', 'None')`)
*   `riskLevel` (`enum('Low', 'Medium', 'High', 'Critical')`)
*   `confidence` (`float`)
*   `blocked` (`boolean`): `true` if active inline blocking was triggered.
*   `alertGenerated` (`boolean`): `true` if reported to the incident list.
*   `incidentId` (`int`): FK referencing `incidents.id`.
*   `createdAt` (`timestamp`)

---

## 5. Machine Learning and Experiments

### `automl_sessions`
Detailed history of AutoML pipeline sessions (trainings, datasets, parameters, and evaluations).
*   `id` (`int`, PK, Auto-increment)
*   `sessionName` (`varchar(255)`)
*   `moduleType` (`enum('TRK25', 'VoltRuptor', 'Combined')`)
*   `algorithm` (`enum('Random Forest', 'Isolation Forest', 'One-Class SVM', 'XGBoost', 'LSTM', 'Autoencoder', 'Ensemble')`)
*   `status` (`enum('Initializing', 'Collecting', 'Training', 'Validating', 'Completed', 'Failed')`)
*   `dataOrigin` (`enum('lab', 'live')`)
*   `experimentId` / `runId` (`varchar(96)`)
*   `runName` (`varchar(255)`)
*   **Hyperparameters:**
    *   `learningRate` (`float`)
    *   `epochs` (`int`)
    *   `batchSize` (`int`)
    *   `trainTestSplit` (`float`)
*   **Dataset Association:**
    *   `datasetId` (`int`): FK referencing `datasets.id`.
    *   `datasetName` (`varchar(255)`)
    *   `datasetHash` (`varchar(128)`)
    *   `totalSamples` / `normalSamples` / `anomalySamples` (`int`)
*   **Performance Metrics:**
    *   `accuracy` / `precision` / `recall` / `f1Score` / `rocAuc` / `falsePositiveRate` (`float`)
    *   `metricsJson` (`text`): JSON serialization of all validation curves.
*   **Progress Tracking:**
    *   `currentEpoch` (`int`)
    *   `trainingLoss` / `validationLoss` (`float`)
    *   `trainingDuration` (`int`): Elapsed seconds.
*   **Configuration Metadata:**
    *   `codeVersion` (`varchar(64)`)
    *   `configJson` / `artifactsJson` / `notes` / `tags` (`text`)
*   `trainedBy` (`int`): FK referencing `users.id`.
*   `startedAt` / `completedAt` / `createdAt` / `updatedAt` (`timestamp`)

### `experiments`
Groups multiple training and evaluation runs for academic and comparative research.
*   `id` (`int`, PK, Auto-increment)
*   `experimentId` (`varchar(96)`, Unique): UUID grouping the runs.
*   `title` (`varchar(255)`)
*   `description` (`text`)
*   `datasetId` (`int`): FK referencing `datasets.id`.
*   `trk25Config` (`text`): JSON representing configured feature limits.
*   `hyperparameters` (`text`): JSON representation of tuning grid.
*   `splitData` (`text`): JSON split allocation.
*   `modelVersion` / `trk25Version` / `appVersion` (`varchar(50)`)
*   `lastRunAt` (`timestamp`)
*   `createdBy` (`int`): FK referencing `users.id`.
*   `createdAt` / `updatedAt` (`timestamp`)

### `experiment_runs`
An individual run inside an experiment session, capturing precise training inputs and outputs.
*   `id` (`int`, PK, Auto-increment)
*   `experimentDbId` (`int`): FK referencing `experiments.id` (cascaded on deletion).
*   `sourceType` (`enum('automl_session', 'ingested_dataset', 'hai')`)
*   `automlSessionId` (`int`): FK referencing `automl_sessions.id`.
*   `ingestedDatasetId` (`int`): FK referencing `ingested_datasets.id`.
*   `runId` / `runName` (`varchar(96)`)
*   `moduleType` (`enum('TRK25', 'VoltRuptor', 'Combined')`)
*   `algorithm` (`varchar(128)`)
*   `datasetName` / `datasetHash` (`varchar(255)`)
*   `totalSamples` / `normalSamples` / `anomalySamples` (`int`)
*   `accuracy` / `precision` / `recall` / `f1Score` / `rocAuc` / `falsePositiveRate` (`float`)
*   `metricsJson` / `configJson` / `artifactsJson` (`text`)
*   `createdBy` (`int`): FK referencing `users.id`.
*   `createdAt` (`timestamp`)

---

## 6. Baseline and Threshold Management

### `baseline_metrics`
Defines historical mathematical normal envelopes (mean, standard deviation, and boundaries) over 7-day rolling windows.
*   `id` (`int`, PK, Auto-increment)
*   `metricName` (`varchar(255)`): Target variable (e.g. "Payload Entropy", "Scan Jitter").
*   `protocol` (`varchar(50)`): Target protocol context (null = global baseline).
*   `avgValue` (`float`): Rolling average.
*   `minValue` / `maxValue` (`float`): Recorded boundaries.
*   `stdDev` (`float`): Standard deviation.
*   `sampleCount` (`int`): Number of data points analyzed.
*   `periodDays` (`int`): Moving window duration. Defaults to `7`.
*   `calculatedAt` (`timestamp`): Calculation time.
*   `notes` / `createdAt` (`text` / `timestamp`)

### `threshold_settings`
Configurable warning and critical triggers for network features and safety parameters.
*   `id` (`int`, PK, Auto-increment)
*   `moduleType` (`enum('TRK25', 'VoltRuptor', 'Protocol')`)
*   `featureName` (`varchar(255)`)
*   `warningThreshold` / `criticalThreshold` (`float`)
*   `sensitivity` (`enum('Low', 'Medium', 'High', 'Custom')`)
*   `enabled` (`boolean`): Active indicator.
*   `generateAlert` (`boolean`): Trigger ticket creation.
*   `alertPriority` (`enum('Low', 'Medium', 'High', 'Critical')`)
*   `description` (`text`)
*   `lastModifiedBy` (`int`): FK referencing `users.id`.
*   `createdAt` / `updatedAt` (`timestamp`)

---

## 7. Data Ingestion Hub

### `ingested_datasets`
Registry of uploaded pcap, csv, or json files processed by the Dataset Loader.
*   `id` (`int`, PK, Auto-increment)
*   `filename` (`varchar(255)`)
*   `fileType` (`enum('pcap', 'csv', 'json')`)
*   `fileSizeBytes` (`int`)
*   `fileHash` (`varchar(128)`)
*   `s3Key` / `s3Url` (`varchar(512)` / `varchar(1024)`)
*   `status` (`enum('uploading', 'parsing', 'ready', 'training', 'error')`)
*   `errorMessage` (`text`)
*   `totalRows` / `attackRows` / `normalRows` (`int`)
*   `protocols` (`varchar(512)`): Comma-separated protocols.
*   `sourceIps` / `destIps` (`varchar(1024)`): Sampled source and destination IPs.
*   `captureStart` / `captureEnd` (`timestamp`): Timeline of capture.
*   `syncedToTraffic` / `syncedToBaseline` / `syncedToIncidents` / `syncedToAutoml` (`boolean`): Consumers markers.
*   `uploadedBy` (`int`): FK referencing `users.id`.
*   `uploadedAt` / `parsedAt` (`timestamp`)

### `ingested_records`
Fine-grained records extracted from ingested files, mapped to the TRK25 template.
*   `id` (`int`, PK, Auto-increment)
*   `datasetId` (`int`): FK referencing `ingested_datasets.id` (cascaded on deletion).
*   `timestamp` (`timestamp`)
*   `srcIp` / `dstIp` (`varchar(45)`)
*   `srcPort` / `dstPort` (`int`)
*   `protocol` (`varchar(50)`)
*   `frameLength` (`int`)
*   `payloadEntropy` / `packetRate` / `byteRate` / `iatMean` / `iatStd` / `burstRate` / `anomalyScore` (`float`)
*   `modbusFunc` / `modbusRegister` (`int`)
*   `isAttack` (`boolean`): True if ground-truth labeled.
*   `attackType` (`varchar(100)`)
*   `createdAt` (`timestamp`)

### `training_provenance`
Tracks dataset lineage, documenting exactly which ingested datasets contributed to a trained model.
*   `id` (`int`, PK, Auto-increment)
*   `modelTrainingId` (`int`): FK referencing `model_training.id`.
*   `sourceType` (`enum('hai', 'ingested')`)
*   `sourceLabel` (`varchar(255)`): Dataset label.
*   `rowCount` / `attackRows` (`int`)
*   `ingestedDatasetId` (`int`): FK referencing `ingested_datasets.id`.
*   `trainedAt` (`timestamp`)

---

## 8. Network Discovery and Probes

### `ot_probe_readings`
Aggregated readings pushed by distributed HermesSentinel agents scanning network segments.
*   `id` (`int`, PK, Auto-increment)
*   `probeId` (`varchar(128)`): Unique agent identifier.
*   `probeVersion` (`varchar(32)`)
*   `device` (`varchar(255)`)
*   `register` (`varchar(64)`)
*   `value` (`float`)
*   `protocol` (`varchar(50)`)
*   `quality` (`varchar(32)`): OPC-UA or communication quality marker.
*   `arpTable` (`json`): Captured local ARP mapping.
*   `listeningPorts` (`json`): Port scanning results.
*   `localAnomalyFlag` (`boolean`)
*   `localAnomalyScore` (`float`)
*   `collectedAt` / `receivedAt` / `createdAt` (`timestamp`)
*   *Indexes*:
    *   `ot_probe_time_idx` (Unique index on `collectedAt`, `id`)
    *   `ot_probe_device_idx` (Unique index on `device`, `collectedAt`)

### `ot_topology_nodes`
Represents the discovered asset topology model built from probe readings.
*   `id` (`int`, PK, Auto-increment)
*   `ipAddress` (`varchar(45)`)
*   `macAddress` (`varchar(17)`)
*   `hostname` (`varchar(255)`)
*   `deviceType` / `vendor` / `protocol` (`varchar(100)` / `varchar(255)` / `varchar(100)`)
*   `isAuthorized` (`boolean`): Authorized network node flag.
*   `isActive` (`boolean`): Currently online.
*   `firstSeen` / `lastSeen` (`timestamp`)
*   `securityZone` / `conduit` (`varchar(100)`)
*   `riskScore` (`float`): Calculated topology threat risk.
*   `notes` / `createdAt` / `updatedAt` (`text` / `timestamp`)

---

## 9. Regulatory Compliance

### `compliance_reports`
Stores compliance audits evaluated against cybersecurity standards.
*   `id` (`int`, PK, Auto-increment)
*   `standard` (`varchar(50)`): Standard code (e.g. `IEC62443`, `NIS2`, `NIST_CSF`).
*   `overallScore` (`int`): Global score percentage ($0$ to $100$).
*   `tier` (`varchar(50)`): Compliance level achieved (e.g. `SL-3`).
*   `controlsJson` (`text`): JSON serialization of checked compliance rules.
*   `summary` (`text`): Executive summary and recommendations.
*   `generatedAt` (`timestamp`)
*   *Indexes*:
    *   `compliance_standard_ts_idx` (Unique index on `standard`, `generatedAt`)
