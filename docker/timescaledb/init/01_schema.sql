-- ============================================================================
-- SentinelGuard TimescaleDB Schema
-- ---------------------------------------------------------------------------
-- Time-series optimized storage for ICS/OT sensor data.
-- Retention: 90 days hot (SSD), 2 years cold (S3 via pg_partman + tiered storage)
--
-- Run on TimescaleDB (PostgreSQL 16 + TimescaleDB extension)
-- ============================================================================

-- Enable TimescaleDB extension
CREATE EXTENSION IF NOT EXISTS timescaledb CASCADE;
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;

-- ── Sensor Readings (main time-series table) ────────────────────────────────
-- Stores raw PLC/HMI sensor values from MQTT / OPC-UA ingestion
CREATE TABLE IF NOT EXISTS sensor_readings (
    time            TIMESTAMPTZ     NOT NULL,
    asset_id        VARCHAR(64)     NOT NULL,   -- PLC/HMI asset identifier
    tag_name        VARCHAR(255)    NOT NULL,   -- OPC-UA NodeId or Sparkplug B metric name
    value           DOUBLE PRECISION,           -- numeric sensor value
    quality         SMALLINT        NOT NULL DEFAULT 192,  -- OPC-UA quality code (192=Good)
    source_protocol VARCHAR(50),                -- MQTT, OPC-UA, Modbus, DNP3
    source_ip       INET,
    raw_value       JSONB,                      -- original payload (for audit)
    PRIMARY KEY (time, asset_id, tag_name)
);

-- Convert to hypertable (TimescaleDB magic: automatic partitioning by time)
SELECT create_hypertable('sensor_readings', 'time',
    chunk_time_interval => INTERVAL '1 day',
    if_not_exists       => TRUE
);

-- Compress chunks older than 7 days (up to 95% space savings)
ALTER TABLE sensor_readings SET (
    timescaledb.compress,
    timescaledb.compress_segmentby = 'asset_id, tag_name',
    timescaledb.compress_orderby   = 'time DESC'
);

SELECT add_compression_policy('sensor_readings',
    compress_after => INTERVAL '7 days',
    if_not_exists  => TRUE
);

-- Retention: drop data older than 90 days (configure per deployment)
SELECT add_retention_policy('sensor_readings',
    drop_after    => INTERVAL '90 days',
    if_not_exists => TRUE
);

-- ── Anomaly Events (detected anomalies with ML scores) ─────────────────────
CREATE TABLE IF NOT EXISTS anomaly_events (
    time            TIMESTAMPTZ     NOT NULL,
    asset_id        VARCHAR(64)     NOT NULL,
    anomaly_score   FLOAT           NOT NULL,
    is_confirmed    BOOLEAN         NOT NULL DEFAULT FALSE,
    severity        VARCHAR(20),                -- critical, high, medium, low
    model_name      VARCHAR(255),
    model_version   VARCHAR(50),
    feature_vector  JSONB,                      -- feature values that triggered detection
    explanation     JSONB,                      -- SHAP values
    incident_id     INTEGER,                    -- FK to MySQL incidents table
    PRIMARY KEY (time, asset_id)
);

SELECT create_hypertable('anomaly_events', 'time',
    chunk_time_interval => INTERVAL '1 day',
    if_not_exists       => TRUE
);

ALTER TABLE anomaly_events SET (
    timescaledb.compress,
    timescaledb.compress_segmentby = 'asset_id, severity',
    timescaledb.compress_orderby   = 'time DESC'
);

SELECT add_compression_policy('anomaly_events',
    compress_after => INTERVAL '14 days',
    if_not_exists  => TRUE
);

SELECT add_retention_policy('anomaly_events',
    drop_after    => INTERVAL '730 days',   -- 2 years for anomalies
    if_not_exists => TRUE
);

-- ── Protocol Traffic Stats (aggregated network telemetry) ──────────────────
CREATE TABLE IF NOT EXISTS protocol_stats (
    time            TIMESTAMPTZ     NOT NULL,
    source_ip       INET            NOT NULL,
    destination_ip  INET            NOT NULL,
    protocol        VARCHAR(50)     NOT NULL,
    packet_count    INTEGER         NOT NULL DEFAULT 0,
    byte_count      BIGINT          NOT NULL DEFAULT 0,
    avg_latency_ms  FLOAT,
    error_count     INTEGER         NOT NULL DEFAULT 0,
    PRIMARY KEY (time, source_ip, destination_ip, protocol)
);

SELECT create_hypertable('protocol_stats', 'time',
    chunk_time_interval => INTERVAL '1 hour',
    if_not_exists       => TRUE
);

ALTER TABLE protocol_stats SET (
    timescaledb.compress,
    timescaledb.compress_segmentby = 'protocol',
    timescaledb.compress_orderby   = 'time DESC'
);

SELECT add_compression_policy('protocol_stats',
    compress_after => INTERVAL '24 hours',
    if_not_exists  => TRUE
);

SELECT add_retention_policy('protocol_stats',
    drop_after    => INTERVAL '90 days',
    if_not_exists => TRUE
);

-- ── Continuous Aggregates (pre-computed rollups for fast queries) ───────────

-- 5-minute rollup for anomaly scores per asset
CREATE MATERIALIZED VIEW IF NOT EXISTS anomaly_scores_5min
    WITH (timescaledb.continuous) AS
SELECT
    time_bucket('5 minutes', time) AS bucket,
    asset_id,
    AVG(anomaly_score)  AS avg_score,
    MAX(anomaly_score)  AS max_score,
    MIN(anomaly_score)  AS min_score,
    COUNT(*)            AS sample_count,
    SUM(CASE WHEN is_confirmed THEN 1 ELSE 0 END) AS confirmed_count
FROM anomaly_events
GROUP BY bucket, asset_id
WITH NO DATA;

SELECT add_continuous_aggregate_policy('anomaly_scores_5min',
    start_offset => INTERVAL '1 hour',
    end_offset   => INTERVAL '5 minutes',
    schedule_interval => INTERVAL '5 minutes',
    if_not_exists => TRUE
);

-- 1-hour rollup for sensor readings per tag
CREATE MATERIALIZED VIEW IF NOT EXISTS sensor_readings_1h
    WITH (timescaledb.continuous) AS
SELECT
    time_bucket('1 hour', time) AS bucket,
    asset_id,
    tag_name,
    AVG(value)    AS avg_value,
    MAX(value)    AS max_value,
    MIN(value)    AS min_value,
    STDDEV(value) AS std_value,
    COUNT(*)      AS sample_count,
    MIN(quality)  AS min_quality   -- worst quality in bucket
FROM sensor_readings
GROUP BY bucket, asset_id, tag_name
WITH NO DATA;

SELECT add_continuous_aggregate_policy('sensor_readings_1h',
    start_offset => INTERVAL '2 hours',
    end_offset   => INTERVAL '1 hour',
    schedule_interval => INTERVAL '1 hour',
    if_not_exists => TRUE
);

-- 24-hour protocol traffic summary
CREATE MATERIALIZED VIEW IF NOT EXISTS protocol_daily_summary
    WITH (timescaledb.continuous) AS
SELECT
    time_bucket('24 hours', time) AS bucket,
    protocol,
    SUM(packet_count)  AS total_packets,
    SUM(byte_count)    AS total_bytes,
    AVG(avg_latency_ms) AS avg_latency,
    SUM(error_count)   AS total_errors,
    COUNT(DISTINCT source_ip) AS unique_sources
FROM protocol_stats
GROUP BY bucket, protocol
WITH NO DATA;

SELECT add_continuous_aggregate_policy('protocol_daily_summary',
    start_offset => INTERVAL '2 days',
    end_offset   => INTERVAL '1 day',
    schedule_interval => INTERVAL '1 day',
    if_not_exists => TRUE
);

-- ── Indexes ─────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_sensor_asset_tag  ON sensor_readings (asset_id, tag_name, time DESC);
CREATE INDEX IF NOT EXISTS idx_anomaly_severity  ON anomaly_events (severity, time DESC) WHERE is_confirmed = TRUE;
CREATE INDEX IF NOT EXISTS idx_anomaly_score_high ON anomaly_events (anomaly_score DESC, time DESC) WHERE anomaly_score > 0.7;

-- ── Example queries (for reference) ─────────────────────────────────────────
-- Last 1 hour anomaly score for asset:
--   SELECT bucket, avg_score FROM anomaly_scores_5min
--   WHERE asset_id = '192.168.1.10' AND bucket > NOW() - INTERVAL '1 hour'
--   ORDER BY bucket;
--
-- Sensor trend last 24h (pre-aggregated):
--   SELECT bucket, avg_value, max_value FROM sensor_readings_1h
--   WHERE asset_id = 'PLC-S7-1500-01' AND tag_name = 'ns=2;i=2'
--     AND bucket > NOW() - INTERVAL '24 hours'
--   ORDER BY bucket;

COMMENT ON TABLE sensor_readings  IS 'Raw OT/ICS sensor values ingested via MQTT/OPC-UA. Hypertable with daily chunks, 7-day compression, 90-day retention.';
COMMENT ON TABLE anomaly_events   IS 'ML-detected anomalies with SHAP explanations. 2-year retention for forensics.';
COMMENT ON TABLE protocol_stats   IS 'Aggregated network protocol statistics from traffic capture.';
