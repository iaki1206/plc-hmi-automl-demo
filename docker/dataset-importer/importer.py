"""
NeoFlame — ICS Dataset Importer
================================
Reads real ICS/OT datasets from /datasets volume and imports into MySQL
using the EXISTING ingested_datasets + ingested_records schema.

Datasets supported:
  - SWaT A12  (Swat/SWaT.A12_Mar 2026/SWaT.A12_OTDataset_Mar_26/*.csv)
  - BATADAL   (Batadal/BATADAL_dataset*.csv)

Each dataset is registered in `ingested_datasets` and its records
stored in `ingested_records` (TRK25 feature table).

Flask API on :5001  — /status  /datasets  /health
"""

import os
import csv
import glob
import math
import time
import json
import threading
import mysql.connector
from datetime import datetime, timezone
from flask import Flask, jsonify

# ── Config ────────────────────────────────────────────────────────────────────
DB_HOST = os.getenv("DB_HOST", "db")
DB_PORT = int(os.getenv("DB_PORT", "3306"))
DB_USER = os.getenv("MYSQL_USER", "neoflame")
DB_PASS = os.getenv("MYSQL_PASSWORD", "neoflame")
DB_NAME = os.getenv("MYSQL_DATABASE", "neoflame")
DATASETS_PATH = os.getenv("DATASETS_PATH", "/datasets")
BATCH_SIZE = int(os.getenv("BATCH_SIZE", "1000"))

# ── Shared state for Flask API ────────────────────────────────────────────────
state = {
    "status": "starting",
    "datasets": [],
    "current": None,
    "progress": 0,
    "total": 0,
    "errors": [],
    "started_at": datetime.now(timezone.utc).isoformat(),
    "finished_at": None,
}

# ── Flask API ─────────────────────────────────────────────────────────────────
app = Flask(__name__)

@app.route("/health")
def health():
    return jsonify({"ok": True})

@app.route("/status")
def get_status():
    return jsonify(state)

@app.route("/datasets")
def get_datasets():
    return jsonify(state["datasets"])

def run_flask():
    app.run(host="0.0.0.0", port=5001, use_reloader=False, threaded=True)

# ── DB ────────────────────────────────────────────────────────────────────────
def get_connection():
    for attempt in range(40):
        try:
            conn = mysql.connector.connect(
                host=DB_HOST, port=DB_PORT,
                user=DB_USER, password=DB_PASS,
                database=DB_NAME, connect_timeout=10,
                autocommit=False
            )
            print(f"[importer] ✅ Connected to MySQL at {DB_HOST}:{DB_PORT}")
            return conn
        except Exception as e:
            print(f"[importer] Waiting for DB ({attempt+1}/40): {e}")
            time.sleep(5)
    raise RuntimeError("Cannot connect to MySQL after 40 attempts")


def register_dataset(cursor, filename, total_rows, attack_rows, protocols_csv):
    """Upsert into ingested_datasets, return ID."""
    now = datetime.now(timezone.utc)
    normal_rows = max(0, total_rows - attack_rows)
    cursor.execute(
        "SELECT id FROM ingested_datasets WHERE filename=%s LIMIT 1",
        (filename,)
    )
    row = cursor.fetchone()
    if row:
        did = row[0]
        cursor.execute(
            """UPDATE ingested_datasets SET
               totalRows=%s, normalRows=%s, attackRows=%s,
               protocols=%s, status='ready', parsedAt=%s, syncedToAutoml=1
               WHERE id=%s""",
            (total_rows, normal_rows, attack_rows, protocols_csv, now, did)
        )
        return did
    else:
        cursor.execute(
            """INSERT INTO ingested_datasets
               (filename, fileType, fileSizeBytes, status,
                totalRows, normalRows, attackRows, protocols,
                syncedToAutoml, uploadedAt, parsedAt)
               VALUES (%s,'csv',0,'ready',%s,%s,%s,%s,1,%s,%s)""",
            (filename, total_rows, normal_rows, attack_rows,
             protocols_csv, now, now)
        )
        return cursor.lastrowid


def insert_records_batch(cursor, rows):
    """Bulk insert into ingested_records."""
    sql = """
        INSERT IGNORE INTO ingested_records
          (datasetId, timestamp, srcIp, dstIp, srcPort, dstPort,
           protocol, frameLength, payloadEntropy,
           packetRate, byteRate, modbusFunc, modbusRegister,
           anomalyScore, isAttack, attackType)
        VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
    """
    cursor.executemany(sql, rows)


def f(val):
    """Safe float conversion."""
    try:
        v = float(val)
        return None if math.isnan(v) or math.isinf(v) else round(v, 6)
    except (TypeError, ValueError):
        return None


# ── SWaT A12 Parser ───────────────────────────────────────────────────────────
def parse_swat_a12(filepath, dataset_id):
    """
    SWaT A12 CSV columns (1-second resolution):
      t_stamp, P1_STATE, LIT101.Pv, FIT101.Pv, MV101.Status, P101.Status,
      P2_STATE, FIT201.Pv, AIT201.Pv, AIT202.Pv, AIT203.Pv,
      P3_STATE, AIT301.Pv, AIT302.Pv, LIT301.Pv, FIT301.Pv, DPIT301.Pv,
      P4_STATE, LIT401.Pv, FIT401.Pv, AIT401.Pv, AIT402.Pv,
      P5_STATE, FIT501..FIT504, AIT501..AIT504, PIT501..PIT503,
      P6_STATE, LIT601.Pv, LIT602.Pv, FIT601.Pv, FIT602.Pv ...
    """
    rows = []
    attack_count = 0
    with open(filepath, "r", encoding="utf-8", errors="replace") as fh:
        reader = csv.DictReader(fh)
        for row in reader:
            raw_ts = (row.get("t_stamp") or "").strip()
            try:
                ts = datetime.strptime(raw_ts, "%d-%b-%Y %H:%M:%S")
            except Exception:
                continue

            is_attack = 0  # SWaT A12 OTDataset has no explicit label column

            # Map sensor readings → ingested_records columns
            pressure = f(row.get("LIT101.Pv"))   # P1 tank level (bar proxy)
            flow = f(row.get("FIT101.Pv"))         # P1 flow
            conductivity = f(row.get("AIT201.Pv")) # P2 conductivity
            lit301 = f(row.get("LIT301.Pv"))       # P3 tank level
            fit301 = f(row.get("FIT301.Pv"))       # P3 flow
            lit401 = f(row.get("LIT401.Pv"))       # P4 tank level

            rows.append((
                dataset_id,
                ts,
                "192.168.1.10",   # srcIp (P1 PLC)
                "192.168.1.1",    # dstIp (control)
                502,              # srcPort (Modbus)
                50000,            # dstPort
                "Modbus TCP",     # protocol
                int(pressure or 0) if pressure else None,  # frameLength (proxy)
                f(row.get("DPIT301.Pv")),  # payloadEntropy (differential pressure)
                flow,             # packetRate → flow rate
                fit301,           # byteRate → P3 flow
                1,                # modbusFunc (Read Holding Registers)
                40001,            # modbusRegister (standard)
                None,             # anomalyScore
                is_attack,        # isAttack
                None,             # attackType
            ))
            if is_attack:
                attack_count += 1
    return rows, attack_count


# ── BATADAL Parser ────────────────────────────────────────────────────────────
def parse_batadal(filepath, dataset_id):
    """
    BATADAL CSV columns (hourly):
      DATETIME, L_T1..L_T7 (tank levels m),
      F_PU1..F_PU11 (pump flows L/s), S_PU1..S_PU11 (pump status 0/1),
      F_V2, S_V2, P_J280..P_J422 (junction pressures m),
      ATT_FLAG (0=normal, 1=attack)
    """
    rows = []
    attack_count = 0
    with open(filepath, "r", encoding="utf-8", errors="replace") as fh:
        reader = csv.DictReader(fh)
        for row in reader:
            raw_ts = (row.get("DATETIME") or "").strip()
            ts = None
            for fmt in ("%d/%m/%y %H", "%d/%m/%y %H:%M", "%m/%d/%y %H:%M"):
                try:
                    ts = datetime.strptime(raw_ts, fmt)
                    break
                except Exception:
                    continue
            if ts is None:
                continue

            att = (row.get("ATT_FLAG") or "0").strip()
            try:
                is_attack = 1 if int(float(att)) != 0 else 0
            except Exception:
                is_attack = 0
            if is_attack:
                attack_count += 1

            lt1 = f(row.get("L_T1"))   # Tank 1 level
            lt3 = f(row.get("L_T3"))   # Tank 3 level
            fpu1 = f(row.get("F_PU1")) # Pump 1 flow
            fpu2 = f(row.get("F_PU2")) # Pump 2 flow
            pj280 = f(row.get("P_J280"))  # Junction pressure

            attack_type = "water_infrastructure_attack" if is_attack else None

            rows.append((
                dataset_id,
                ts,
                "172.16.0.10",     # srcIp (SCADA)
                "172.16.0.1",      # dstIp (DCS)
                47808,             # srcPort (DNP3)
                20000,             # dstPort
                "DNP3",            # protocol
                int(lt1 * 10) if lt1 else None,  # frameLength (proxy)
                pj280,             # payloadEntropy (pressure proxy)
                fpu1,              # packetRate → pump 1 flow
                fpu2,              # byteRate → pump 2 flow
                3,                 # modbusFunc (Read Analog Inputs)
                30001,             # modbusRegister
                float(is_attack) * 0.95,  # anomalyScore
                is_attack,
                attack_type,
            ))
    return rows, attack_count


# ── Generic CSV import ────────────────────────────────────────────────────────
def import_dataset(conn, filepath, display_name, protocols, parser_fn):
    cursor = conn.cursor()
    print(f"\n[importer] ━━━ {display_name} ━━━")
    print(f"[importer]   File: {filepath}")

    # Count rows
    with open(filepath, "r", encoding="utf-8", errors="replace") as fh:
        total_rows = sum(1 for _ in fh) - 1

    print(f"[importer]   Rows: {total_rows:,}")
    state["current"] = display_name
    state["total"] = total_rows
    state["progress"] = 0

    # Temporary register with 0 attacks (we'll update after parsing)
    dataset_id = register_dataset(cursor, display_name, total_rows, 0, protocols)
    conn.commit()

    # Parse + insert in streaming batches
    batch = []
    processed = 0
    attack_count = 0
    skipped = 0

    with open(filepath, "r", encoding="utf-8", errors="replace") as fh:
        reader = csv.DictReader(fh)
        for row in reader:
            try:
                record = parser_fn(row, dataset_id)
                if record:
                    batch.append(record)
                    processed += 1
                    if record[14]:  # isAttack column
                        attack_count += 1
            except Exception:
                skipped += 1
                continue

            if len(batch) >= BATCH_SIZE:
                try:
                    insert_records_batch(cursor, batch)
                    conn.commit()
                except Exception as e:
                    print(f"[importer]   ⚠ Batch error: {e}")
                    conn.rollback()
                batch = []
                state["progress"] = processed
                if processed % 10000 == 0:
                    print(f"[importer]   ... {processed:,} rows")

    if batch:
        try:
            insert_records_batch(cursor, batch)
            conn.commit()
        except Exception as e:
            print(f"[importer]   ⚠ Final batch error: {e}")
            conn.rollback()

    # Update attack count
    try:
        normal = max(0, processed - attack_count)
        cursor.execute(
            "UPDATE ingested_datasets SET attackRows=%s, normalRows=%s WHERE id=%s",
            (attack_count, normal, dataset_id)
        )
        conn.commit()
    except Exception:
        pass

    cursor.close()
    print(f"[importer]   ✅ {processed:,} rows imported ({attack_count:,} attacks, {skipped} skipped)")

    state["datasets"].append({
        "id": dataset_id,
        "name": display_name,
        "totalRows": total_rows,
        "importedRows": processed,
        "attackRows": attack_count,
        "skipped": skipped,
        "protocols": protocols,
    })
    return processed, attack_count


# ── Row-level parsers (single-row version for streaming) ─────────────────────
def parse_swat_row(row, dataset_id):
    raw_ts = (row.get("t_stamp") or "").strip()
    try:
        ts = datetime.strptime(raw_ts, "%d-%b-%Y %H:%M:%S")
    except Exception:
        return None

    pressure = f(row.get("LIT101.Pv"))
    flow = f(row.get("FIT101.Pv"))
    fit301 = f(row.get("FIT301.Pv"))
    dp = f(row.get("DPIT301.Pv"))

    return (
        dataset_id, ts,
        "192.168.1.10", "192.168.1.1", 502, 50000,
        "Modbus TCP",
        int(pressure * 10) if pressure else None,
        dp, flow, fit301,
        1, 40001, None, 0, None,
    )


def parse_batadal_row(row, dataset_id):
    raw_ts = (row.get("DATETIME") or "").strip()
    ts = None
    for fmt in ("%d/%m/%y %H", "%d/%m/%y %H:%M"):
        try:
            ts = datetime.strptime(raw_ts, fmt)
            break
        except Exception:
            continue
    if ts is None:
        return None

    att = (row.get("ATT_FLAG") or "0").strip()
    try:
        is_attack = 1 if int(float(att)) != 0 else 0
    except Exception:
        is_attack = 0

    lt1 = f(row.get("L_T1"))
    fpu1 = f(row.get("F_PU1"))
    fpu2 = f(row.get("F_PU2"))
    pj280 = f(row.get("P_J280"))

    return (
        dataset_id, ts,
        "172.16.0.10", "172.16.0.1", 47808, 20000,
        "DNP3",
        int(lt1 * 10) if lt1 else None,
        pj280, fpu1, fpu2,
        3, 30001,
        float(is_attack) * 0.95 if is_attack else None,
        is_attack,
        "water_infrastructure_attack" if is_attack else None,
    )

def parse_wadi_row(row, dataset_id):
    date_str = (row.get("Date ") or "").strip()
    time_str = (row.get("Time") or "").strip()
    ts = None
    if date_str and time_str:
        raw_ts = f"{date_str} {time_str}"
        for fmt in ("%m/%d/%y %H:%M:%S.000", "%m/%d/%y %H:%M:%S", "%m/%d/%Y %H:%M:%S.000", "%m/%d/%Y %H:%M:%S"):
            try:
                ts = datetime.strptime(raw_ts, fmt)
                break
            except Exception:
                continue
    if ts is None:
        return None

    att = (row.get("Attack LABLE (1:No Attack, -1:Attack)") or "1").strip()
    try:
        is_attack = 1 if int(float(att)) == -1 else 0
    except Exception:
        is_attack = 0

    flow1 = f(row.get("1_FIT_001_PV"))
    level1 = f(row.get("1_LT_001_PV"))
    pressure1 = f(row.get("2_PIT_001_PV"))

    return (
        dataset_id, ts,
        "192.168.1.10", "192.168.1.1", 502, 50000,
        "Modbus TCP",
        int(level1 * 10) if level1 else None,
        pressure1, flow1, flow1,
        1, 40001,
        float(is_attack) * 0.95 if is_attack else None,
        is_attack,
        "wadi_water_distribution_attack" if is_attack else None,
    )



# ── Main ──────────────────────────────────────────────────────────────────────
def main():
    threading.Thread(target=run_flask, daemon=True).start()
    print("[importer] 🚀 Flask API running on :5001")

    conn = get_connection()
    state["status"] = "running"
    total_imported = 0

    # ── 1. SWaT A12 ──────────────────────────────────────────────────────────
    swat_glob = os.path.join(
        DATASETS_PATH, "Swat", "SWaT.A12_Mar 2026",
        "SWaT.A12_OTDataset_Mar_26", "*.csv"
    )
    swat_files = glob.glob(swat_glob)
    if swat_files:
        for fp in swat_files:
            fname = os.path.basename(fp)
            n, _ = import_dataset(conn, fp, f"SWaT-A12 {fname}", "Modbus TCP", parse_swat_row)
            total_imported += n
    else:
        msg = f"No SWaT A12 CSVs at: {swat_glob}"
        print(f"[importer] ⚠ {msg}")
        state["errors"].append(msg)

    # ── 2. BATADAL ────────────────────────────────────────────────────────────
    batadal_files = sorted(glob.glob(
        os.path.join(DATASETS_PATH, "Batadal", "BATADAL_dataset*.csv")
    ))
    if batadal_files:
        for fp in batadal_files:
            fname = os.path.basename(fp)
            n, _ = import_dataset(conn, fp, f"BATADAL {fname}", "DNP3", parse_batadal_row)
            total_imported += n
    else:
        msg = f"No BATADAL CSVs at: {DATASETS_PATH}/Batadal"
        print(f"[importer] ⚠ {msg}")
        state["errors"].append(msg)

    # ── 3. WADI ───────────────────────────────────────────────────────────────
    wadi_glob = os.path.join(DATASETS_PATH, "WADI", "WADI_attackdataLABLE.csv")
    wadi_files = glob.glob(wadi_glob)
    if wadi_files:
        for fp in wadi_files:
            fname = os.path.basename(fp)
            n, _ = import_dataset(conn, fp, f"WADI {fname}", "Modbus TCP", parse_wadi_row)
            total_imported += n
    else:
        msg = f"No WADI CSVs at: {wadi_glob}"
        print(f"[importer] ⚠ {msg}")
        state["errors"].append(msg)

    conn.close()
    print(f"\n[importer] 🎉 Finished! Total rows imported: {total_imported:,}")
    state["status"] = "completed"
    state["current"] = None
    state["finished_at"] = datetime.now(timezone.utc).isoformat()

    print("[importer] 📡 Staying alive — serving Flask API on :5001")
    while True:
        time.sleep(60)


if __name__ == "__main__":
    main()
