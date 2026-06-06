#!/usr/bin/env python3
"""
HermesAgent v1.0 — Distributed OT Network Probe
=============================================
Deploy on any Linux machine in an OT network segment.
Collects: ARP table, open ports, local Modbus registers (passive),
          basic packet stats via /proc/net/dev.

Usage:
  pip install requests pymodbus
  python3 neoagent.py

Environment variables (or edit CONFIG below):
  HERMES_SERVER   — URL of HermesFlame server (e.g. http://192.168.1.200)
  HERMES_KEY      — API key (must match HERMES_API_KEY on server)
  HERMES_IFACE    — Network interface to monitor (default: eth0)
  PROBE_ID     — Unique name for this agent (default: hostname)
  INTERVAL     — Seconds between reports (default: 30)
"""

import os
import time
import json
import socket
import subprocess
import logging
import platform
import re
from datetime import datetime, timezone

# ── Try optional imports ────────────────────────────────────────────────────────
try:
    import requests
    HAS_REQUESTS = True
except ImportError:
    HAS_REQUESTS = False
    print("[HermesAgent] WARNING: 'requests' not installed. Run: pip install requests")

try:
    from pymodbus.client import ModbusTcpClient
    HAS_MODBUS = True
except ImportError:
    HAS_MODBUS = False

# ── Configuration ───────────────────────────────────────────────────────────────
CONFIG = {
    "neo_server": os.environ.get("HERMES_SERVER", "http://localhost"),
    "neo_key":    os.environ.get("HERMES_KEY",    "hermes-neoflame-secret-key-2026"),
    "probe_id":   os.environ.get("PROBE_ID",   socket.gethostname()),
    "iface":      os.environ.get("HERMES_IFACE",  "eth0"),
    "interval":   int(os.environ.get("INTERVAL", "30")),
    # Modbus targets to poll (passive read-only)
    "modbus_targets": json.loads(os.environ.get("MODBUS_TARGETS", "[]")),
    # e.g. [{"host": "192.168.1.10", "unit": 1, "registers": [0, 1, 2]}]
}

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [HermesAgent] %(levelname)s %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S"
)
log = logging.getLogger("neoagent")

# ── ARP Table ──────────────────────────────────────────────────────────────────
def get_arp_table() -> list[dict]:
    """Read ARP table — works on Linux and Windows."""
    entries = []
    try:
        if platform.system() == "Windows":
            out = subprocess.check_output(["arp", "-a"], text=True, timeout=5)
            for line in out.splitlines():
                m = re.search(r"(\d+\.\d+\.\d+\.\d+)\s+([\w-]{17})", line)
                if m:
                    entries.append({"ip": m.group(1), "mac": m.group(2).replace("-", ":").lower()})
        else:
            # Try /proc/net/arp first (Linux)
            with open("/proc/net/arp") as f:
                for line in f.readlines()[1:]:
                    parts = line.split()
                    if len(parts) >= 4 and parts[2] != "0x0":
                        entries.append({"ip": parts[0], "mac": parts[3]})
    except Exception as e:
        log.warning(f"ARP table read failed: {e}")
        # Fallback: arp command
        try:
            out = subprocess.check_output(["arp", "-n"], text=True, timeout=5)
            for line in out.splitlines()[1:]:
                parts = line.split()
                if len(parts) >= 3 and parts[2] not in ("(incomplete)", "failed"):
                    entries.append({"ip": parts[0], "mac": parts[2]})
        except Exception:
            pass
    return entries

# ── Open Ports (local) ─────────────────────────────────────────────────────────
def get_listening_ports() -> list[int]:
    """Get locally bound TCP ports — Linux /proc/net/tcp or ss command."""
    ports = set()
    try:
        # Try ss (modern Linux)
        out = subprocess.check_output(["ss", "-tlnp"], text=True, timeout=5)
        for line in out.splitlines()[1:]:
            m = re.search(r":(\d+)\s", line)
            if m:
                ports.add(int(m.group(1)))
    except Exception:
        try:
            with open("/proc/net/tcp") as f:
                for line in f.readlines()[1:]:
                    parts = line.split()
                    if len(parts) > 1:
                        local_addr = parts[1]
                        port_hex = local_addr.split(":")[1]
                        ports.add(int(port_hex, 16))
        except Exception:
            pass
    # Filter to interesting OT/SCADA ports
    OT_PORTS = {21, 22, 23, 80, 102, 443, 502, 1911, 2222, 4840,
                20000, 34962, 44818, 47808, 102, 2404}
    return sorted(ports & OT_PORTS) or sorted(list(ports))[:20]

# ── Network Stats ──────────────────────────────────────────────────────────────
def get_iface_stats(iface: str) -> dict:
    """Read bytes/packets from /proc/net/dev."""
    try:
        with open("/proc/net/dev") as f:
            for line in f:
                if iface in line:
                    nums = re.findall(r"\d+", line.split(":")[1])
                    if len(nums) >= 9:
                        return {
                            "rx_bytes":   int(nums[0]),
                            "rx_packets": int(nums[1]),
                            "tx_bytes":   int(nums[8]),
                            "tx_packets": int(nums[9]),
                        }
    except Exception:
        pass
    return {}

# ── Modbus Passive Read ────────────────────────────────────────────────────────
def read_modbus_registers(targets: list[dict]) -> list[dict]:
    """Passively read Modbus holding registers from configured PLCs."""
    if not HAS_MODBUS or not targets:
        return []
    results = []
    for t in targets:
        try:
            client = ModbusTcpClient(t["host"], port=t.get("port", 502), timeout=3)
            if client.connect():
                regs = t.get("registers", list(range(0, 10)))
                rr = client.read_holding_registers(regs[0], len(regs), slave=t.get("unit", 1))
                if not rr.isError():
                    results.append({
                        "device": t["host"],
                        "unit": t.get("unit", 1),
                        "registers": dict(zip(regs, rr.registers)),
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                    })
                client.close()
        except Exception as e:
            log.debug(f"Modbus read {t['host']} failed: {e}")
    return results

# ── Anomaly Detection (local, lightweight) ────────────────────────────────────
_prev_stats: dict = {}

def detect_local_anomaly(arp: list, ports: list, stats: dict) -> bool:
    """Simple local anomaly: spike in traffic or new devices."""
    global _prev_stats
    anomaly = False

    # New ARP entry appeared
    prev_ips = set(_prev_stats.get("arp_ips", []))
    current_ips = {e["ip"] for e in arp}
    new_ips = current_ips - prev_ips
    if new_ips and _prev_stats:
        log.warning(f"NEW DEVICE DETECTED: {new_ips}")
        anomaly = True

    # Traffic spike: >5x previous rate
    prev_rx = _prev_stats.get("rx_bytes", 0)
    curr_rx = stats.get("rx_bytes", 0)
    if prev_rx > 0 and curr_rx > prev_rx * 5:
        log.warning(f"TRAFFIC SPIKE: {curr_rx - prev_rx} bytes delta")
        anomaly = True

    _prev_stats = {"arp_ips": list(current_ips), "rx_bytes": curr_rx}
    return anomaly

# ── Send to HermesFlame ──────────────────────────────────────────────────────────
def send_report(arp: list, ports: list, stats: dict, modbus: list, anomaly: bool) -> bool:
    if not HAS_REQUESTS:
        log.error("requests library missing — cannot send report")
        return False

    payload = {
        "probeId":          CONFIG["probe_id"],
        "device":           CONFIG["probe_id"],
        "protocol":         "HermesAgent",
        "arpTable":         arp,
        "listeningPorts":   ports,
        "localAnomalyFlag": anomaly,
        "collectedAt":      datetime.now(timezone.utc).isoformat(),
        "metadata": {
            "iface":        CONFIG["iface"],
            "iface_stats":  stats,
            "modbus_reads": modbus,
            "agent_version":"1.0",
            "platform":     platform.system(),
            "hostname":     socket.gethostname(),
            "ip":           socket.gethostbyname(socket.gethostname()),
        }
    }

    url = f"{CONFIG['neo_server']}/api/hermes/ot-ingest"
    try:
        r = requests.post(
            url,
            json=payload,
            headers={"X-Hermes-Key": CONFIG["neo_key"], "Content-Type": "application/json"},
            timeout=10
        )
        if r.status_code == 200:
            log.info(f"✓ Report sent → {url} ({len(arp)} ARP, {len(ports)} ports, anomaly={anomaly})")
            return True
        else:
            log.warning(f"Server returned {r.status_code}: {r.text[:200]}")
    except requests.exceptions.ConnectionError:
        log.error(f"Cannot connect to {url} — HermesFlame server unreachable")
    except Exception as e:
        log.error(f"Send failed: {e}")
    return False

# ── Main Loop ─────────────────────────────────────────────────────────────────
def main():
    log.info("=" * 60)
    log.info(f"HermesAgent v1.0 starting on {socket.gethostname()}")
    log.info(f"  Server:   {CONFIG['neo_server']}")
    log.info(f"  Probe ID: {CONFIG['probe_id']}")
    log.info(f"  Interval: {CONFIG['interval']}s")
    log.info(f"  Modbus:   {'enabled (' + str(len(CONFIG['modbus_targets'])) + ' targets)' if CONFIG['modbus_targets'] else 'disabled'}")
    log.info("=" * 60)

    consecutive_failures = 0

    while True:
        try:
            arp     = get_arp_table()
            ports   = get_listening_ports()
            stats   = get_iface_stats(CONFIG["iface"])
            modbus  = read_modbus_registers(CONFIG["modbus_targets"])
            anomaly = detect_local_anomaly(arp, ports, stats)

            ok = send_report(arp, ports, stats, modbus, anomaly)
            if ok:
                consecutive_failures = 0
            else:
                consecutive_failures += 1
                if consecutive_failures >= 5:
                    log.error("5 consecutive failures — check server connectivity")

        except KeyboardInterrupt:
            log.info("HermesAgent stopped by user")
            break
        except Exception as e:
            log.error(f"Unexpected error: {e}", exc_info=True)

        time.sleep(CONFIG["interval"])

if __name__ == "__main__":
    main()
