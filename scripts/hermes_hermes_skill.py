#!/usr/bin/env python3
"""
neo_neoflame_skill.py — HermesFlame integration skill for Hermes Bot
==============================================================
Install on VPS:
  pip install requests schedule

Usage in Hermes:
  from neo_neoflame_skill import HermesFlameSkill
  skill = HermesFlameSkill()
  skill.start_monitor()   # starts autonomous polling every 60s
"""

import os
import time
import json
import logging
import threading
import requests
from datetime import datetime, timezone
from typing import Optional, Callable

# ─── Configuration ────────────────────────────────────────────────────────────
NEOFLAME_BASE   = os.getenv("NEOFLAME_BASE_URL", "https://neoflame.tech")
HERMES_API_KEY     = os.getenv("HERMES_API_KEY", "hermes-neoflame-secret-key-2026")
POLL_INTERVAL   = int(os.getenv("HERMES_POLL_INTERVAL_S", "60"))
AUTO_CORRECT_THRESHOLD_SIGMA = float(os.getenv("HERMES_AUTO_CORRECT_SIGMA", "3.0"))
APPROVAL_THRESHOLD_SIGMA     = float(os.getenv("HERMES_APPROVAL_SIGMA", "4.0"))

logging.basicConfig(level=logging.INFO, format="[HermesFlame] %(asctime)s %(levelname)s %(message)s")
log = logging.getLogger(__name__)


class HermesFlameSkill:
    """
    Autonomous Hermes ↔ HermesFlame skill.
    - Polls alerts every POLL_INTERVAL seconds
    - Notifies user only for important events
    - Requests approval for critical actions
    - Handles routine operations autonomously
    """

    def __init__(
        self,
        notify_fn: Optional[Callable[[str], None]] = None,
        ask_approval_fn: Optional[Callable[[str, int], bool]] = None,
    ):
        """
        notify_fn       — function that sends a Telegram message (e.g. bot.send_message)
        ask_approval_fn — function that asks user YES/NO and returns bool
        """
        self.base     = NEOFLAME_BASE.rstrip("/")
        self.headers  = {"X-Hermes-Key": HERMES_API_KEY, "Content-Type": "application/json"}
        self.notify   = notify_fn or (lambda msg: log.info(f"[NOTIFY] {msg}"))
        self.ask      = ask_approval_fn or (lambda msg, id: True)
        self._seen_alerts: set[int] = set()
        self._running = False

    # ── HTTP helpers ──────────────────────────────────────────────────────────

    def _get(self, path: str, params: dict = {}) -> Optional[dict]:
        try:
            r = requests.get(f"{self.base}{path}", headers=self.headers, params=params, timeout=8)
            r.raise_for_status()
            return r.json()
        except Exception as e:
            log.warning(f"GET {path} failed: {e}")
            return None

    def _post(self, path: str, body: dict = {}) -> Optional[dict]:
        try:
            r = requests.post(f"{self.base}{path}", headers=self.headers, json=body, timeout=8)
            r.raise_for_status()
            return r.json()
        except Exception as e:
            log.warning(f"POST {path} failed: {e}")
            return None

    # ── Skill: Status check ───────────────────────────────────────────────────

    def get_status(self) -> dict:
        """Returns HermesFlame status. Can be called at any time by Hermes."""
        data = self._get("/api/hermes/status")
        if not data:
            return {"ok": False, "error": "HermesFlame unreachable"}
        return data

    def format_status_message(self) -> str:
        s = self.get_status()
        if not s.get("ok"):
            return "🔴 HermesFlame OFFLINE — cannot retrieve status"
        emoji = {"OPERATIONAL": "🟢", "DEGRADED": "🟡", "CRITICAL": "🔴"}.get(s.get("system_status",""), "⚪")
        return (
            f"{emoji} *HermesFlame Status*\n"
            f"Status: {s.get('system_status')}\n"
            f"Open incidents: {s.get('open_incidents', 0)}\n"
            f"  🔴 Critical: {s.get('critical', 0)}\n"
            f"  🟠 High: {s.get('high', 0)}\n"
            f"Uptime: {s.get('uptime_seconds', 0)//3600}h {(s.get('uptime_seconds',0)%3600)//60}m"
        )

    # ── Skill: Alert poller ───────────────────────────────────────────────────

    def check_alerts(self) -> list[dict]:
        """Checks for new alerts. Returns only unseen ones."""
        data = self._get("/api/hermes/alerts")
        if not data or not data.get("ok"):
            return []

        new_alerts = []
        for alert in data.get("alerts", []):
            if alert["id"] not in self._seen_alerts:
                self._seen_alerts.add(alert["id"])
                new_alerts.append(alert)

        return new_alerts

    def _format_alert(self, alert: dict) -> str:
        sev_emoji = {"Critical": "🔴", "High": "🟠", "Medium": "🟡", "Low": "🟢"}.get(alert.get("severity",""), "⚪")
        return (
            f"{sev_emoji} *New Alert #{alert['id']}*\n"
            f"📋 {alert.get('title','?')}\n"
            f"🔌 Protocol: {alert.get('protocol','?')}\n"
            f"⚡ Severity: {alert.get('severity','?')}\n"
            f"🕐 {alert.get('detected_at','?')}\n"
            f"_{alert.get('summary','')}_"
        )

    # ── Skill: Approve / reject ───────────────────────────────────────────────

    def approve_incident(self, incident_id: int, note: str = "") -> bool:
        """Approves a proposed correction. Called after user confirmation."""
        result = self._post(f"/api/hermes/approve/{incident_id}", {
            "approved": True,
            "approved_by": "user_via_neo",
            "note": note
        })
        return result.get("ok", False) if result else False

    def reject_incident(self, incident_id: int, note: str = "") -> bool:
        """Rejects a proposed correction."""
        result = self._post(f"/api/hermes/approve/{incident_id}", {
            "approved": False,
            "approved_by": "user_via_neo",
            "note": note
        })
        return result.get("ok", False) if result else False

    # ── Skill: OT Ingest (from passive sensor) ────────────────────────────────

    def ingest_ot_reading(self, device: str, register: str, value: float,
                          protocol: str = "modbus", quality: str = "good") -> dict:
        """Sends a passively captured process value."""
        return self._post("/api/hermes/ot-ingest", {
            "device": device,
            "register": register,
            "value": value,
            "protocol": protocol,
            "quality": quality,
            "timestamp": datetime.now(timezone.utc).isoformat()
        }) or {"ok": False}

    # ── Skill: Baseline ───────────────────────────────────────────────────────

    def get_baseline(self, device: str) -> dict:
        """Returns the ML baseline for a device/protocol."""
        return self._get(f"/api/hermes/baseline/{device}") or {}

    # ── Skill: Capabilities discovery ────────────────────────────────────────

    def discover_capabilities(self) -> dict:
        """Hermes discovers what HermesFlame can do. Useful at installation."""
        return self._get("/api/hermes/capabilities") or {}

    # ── Autonomous monitor (main loop) ────────────────────────────────────────

    def _monitor_loop(self):
        log.info(f"Monitor started. Poll interval: {POLL_INTERVAL}s")
        last_status_date = None
        last_incident_count = -1
        last_critical_count = -1

        while self._running:
            now = time.time()
            now_dt = datetime.now()

            # Health check daily at 7 AM
            if now_dt.hour >= 7 and last_status_date != now_dt.date():
                status = self.get_status()
                if not status.get("ok"):
                    self.notify("🔴 *HermesFlame OFFLINE!* Cannot reach API. Check Tailscale connection.")
                elif status.get("system_status") == "CRITICAL":
                    current_total = status.get('open_incidents', 0)
                    current_critical = status.get('critical', 0)
                    current_high = status.get('high', 0)
                    
                    # Notify only if there is a change in the number of open/critical incidents
                    if current_total != last_incident_count or current_critical != last_critical_count:
                        uptime_h = status.get('uptime_seconds', 0) // 3600
                        uptime_m = (status.get('uptime_seconds', 0) % 3600) // 60
                        self.notify(
                            f"🚨 HermesFlame Monitor\n\n"
                            f"Sistem CRITICAL (status persistent)\n"
                            f"📊 {current_total} incidente deschise ({current_critical} Critical, {current_high} High)\n"
                            f"Uptime: {uptime_h}h {uptime_m}m | {now_dt.strftime('%H:%M:%S')}\n\n"
                            f"{now_dt.strftime('%d.%m.%Y, %H:%M:%S')}"
                        )
                        last_incident_count = current_total
                        last_critical_count = current_critical
                
                last_status_date = now_dt.date()

            # Check for new alerts
            new_alerts = self.check_alerts()
            for alert in new_alerts:
                severity = alert.get("severity", "")
                msg = self._format_alert(alert)

                if alert.get("requires_approval"):
                    # Request user approval
                    approval_msg = (
                        f"{msg}\n\n"
                        f"🔐 *Action required!*\n"
                        f"Automated correction available. Approve?\n"
                        f"Reply: `/yes_{alert['id']}` or `/no_{alert['id']}`"
                    )
                    self.notify(approval_msg)
                    log.info(f"Alert #{alert['id']} ({severity}) — awaiting user approval")

                elif alert.get("auto_correctable"):
                    # Handle autonomously, notify user
                    log.info(f"Alert #{alert['id']} ({severity}) — autonomous handling")
                    ok = self.approve_incident(alert["id"], note="auto-corrected by Hermes")
                    if ok:
                        self.notify(
                            f"✅ *Auto-correction applied*\n"
                            f"Incident #{alert['id']}: {alert.get('title')}\n"
                            f"Severity: {severity} — handled autonomously."
                        )
                    else:
                        self.notify(f"⚠️ *Auto-correction failed* for incident #{alert['id']}")

                else:
                    # Log only, no notification
                    log.info(f"Alert #{alert['id']} ({severity}) — logged, no action required")

            time.sleep(POLL_INTERVAL)

    def start_monitor(self):
        """Starts the autonomous monitor in a background thread."""
        if self._running:
            log.warning("Monitor is already running!")
            return
        self._running = True
        t = threading.Thread(target=self._monitor_loop, daemon=True)
        t.start()
        log.info("HermesFlame monitor started in background")
        return t

    def stop_monitor(self):
        """Stops the monitor."""
        self._running = False
        log.info("HermesFlame monitor stopped")


# ─── Dependency installer ─────────────────────────────────────────────────────

def check_and_install_dependencies():
    """Checks and installs required dependencies."""
    import subprocess, sys
    deps = ["requests", "schedule"]
    missing = []
    for dep in deps:
        try:
            __import__(dep)
        except ImportError:
            missing.append(dep)

    if missing:
        print(f"[Install] Installing dependencies: {', '.join(missing)}")
        subprocess.check_call([sys.executable, "-m", "pip", "install", *missing])
        print("[Install] ✅ Dependencies installed successfully!")
    else:
        print("[Install] ✅ All dependencies are already installed.")


def test_connection():
    """Tests the connection to HermesFlame. Run this script directly to verify."""
    print(f"\n🔌 Testing connection to HermesFlame: {NEOFLAME_BASE}")
    skill = HermesFlameSkill()

    # Test 1: Status (no auth)
    print("\n1️⃣  GET /api/hermes/status (no auth)...")
    status = skill.get_status()
    print(json.dumps(status, indent=2, default=str))

    # Test 2: Capabilities
    print("\n2️⃣  GET /api/hermes/capabilities...")
    caps = skill.discover_capabilities()
    print(json.dumps(caps, indent=2, default=str))

    # Test 3: Alerts (with auth)
    print("\n3️⃣  GET /api/hermes/alerts (with X-Hermes-Key)...")
    alerts = skill._get("/api/hermes/alerts")
    print(json.dumps(alerts, indent=2, default=str))

    if status.get("ok"):
        print(f"\n✅ Connection OK! HermesFlame is {status.get('system_status')}")
    else:
        print(f"\n❌ Connection FAILED. Check: {NEOFLAME_BASE} and Tailscale network.")


if __name__ == "__main__":
    check_and_install_dependencies()
    test_connection()
