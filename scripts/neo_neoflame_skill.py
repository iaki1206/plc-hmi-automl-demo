#!/usr/bin/env python3
"""
neo_neoflame_skill.py — Skill de integrare NeoFlame pentru Neo Bot
===================================================================
Instalare pe VPS:
  pip install requests schedule

Utilizare în Neo:
  from neo_neoflame_skill import NeoFlameSkill
  skill = NeoFlameSkill()
  skill.start_monitor()   # pornește polling autonom la 60s
"""

import os
import time
import json
import logging
import threading
import requests
from datetime import datetime, timezone
from typing import Optional, Callable

# ─── Configurare ─────────────────────────────────────────────────────────────
NEOFLAME_BASE   = os.getenv("NEOFLAME_BASE_URL", "http://100.103.7.46")
NEO_API_KEY     = os.getenv("NEO_API_KEY", "neo-neoflame-secret-key-2026")
POLL_INTERVAL   = int(os.getenv("NEO_POLL_INTERVAL_S", "60"))
AUTO_CORRECT_THRESHOLD_SIGMA = float(os.getenv("NEO_AUTO_CORRECT_SIGMA", "3.0"))
APPROVAL_THRESHOLD_SIGMA     = float(os.getenv("NEO_APPROVAL_SIGMA", "4.0"))

logging.basicConfig(level=logging.INFO, format="[NeoFlame] %(asctime)s %(levelname)s %(message)s")
log = logging.getLogger(__name__)


class NeoFlameSkill:
    """
    Skill autonom Neo ↔ NeoFlame.
    - Polleaza alertele la fiecare POLL_INTERVAL secunde
    - Notifică user doar pentru evenimente importante
    - Cere aprobare pentru acțiuni critice
    - User nu e în buclă pentru operațiuni rutiniere
    """

    def __init__(
        self,
        notify_fn: Optional[Callable[[str], None]] = None,
        ask_approval_fn: Optional[Callable[[str, int], bool]] = None,
    ):
        """
        notify_fn       — funcție care trimite mesaj pe Telegram (ex: bot.send_message)
        ask_approval_fn — funcție care cere DA/NU de la user și returnează bool
        """
        self.base     = NEOFLAME_BASE.rstrip("/")
        self.headers  = {"X-Neo-Key": NEO_API_KEY, "Content-Type": "application/json"}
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
        """Returnează starea NeoFlame. Poate fi apelat oricând de Neo."""
        data = self._get("/api/neo/status")
        if not data:
            return {"ok": False, "error": "NeoFlame unreachable"}
        return data

    def format_status_message(self) -> str:
        s = self.get_status()
        if not s.get("ok"):
            return "🔴 NeoFlame OFFLINE — nu pot obține status"
        emoji = {"OPERATIONAL": "🟢", "DEGRADED": "🟡", "CRITICAL": "🔴"}.get(s.get("system_status",""), "⚪")
        return (
            f"{emoji} *NeoFlame Status*\n"
            f"Status: {s.get('system_status')}\n"
            f"Incidente deschise: {s.get('open_incidents', 0)}\n"
            f"  🔴 Critical: {s.get('critical', 0)}\n"
            f"  🟠 High: {s.get('high', 0)}\n"
            f"Uptime: {s.get('uptime_seconds', 0)//3600}h {(s.get('uptime_seconds',0)%3600)//60}m"
        )

    # ── Skill: Alert poller ───────────────────────────────────────────────────

    def check_alerts(self) -> list[dict]:
        """Verifică alertele noi. Returnează doar cele nevăzute."""
        data = self._get("/api/neo/alerts")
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
            f"{sev_emoji} *Alertă nouă #{alert['id']}*\n"
            f"📋 {alert.get('title','?')}\n"
            f"🔌 Protocol: {alert.get('protocol','?')}\n"
            f"⚡ Severity: {alert.get('severity','?')}\n"
            f"🕐 {alert.get('detected_at','?')}\n"
            f"_{alert.get('summary','')}_"
        )

    # ── Skill: Approve / reject ───────────────────────────────────────────────

    def approve_incident(self, incident_id: int, note: str = "") -> bool:
        """Aprobă o corecție propusă. Apelat după confirmarea user."""
        result = self._post(f"/api/neo/approve/{incident_id}", {
            "approved": True,
            "approved_by": "user_via_neo",
            "note": note
        })
        return result.get("ok", False) if result else False

    def reject_incident(self, incident_id: int, note: str = "") -> bool:
        """Respinge o corecție propusă."""
        result = self._post(f"/api/neo/approve/{incident_id}", {
            "approved": False,
            "approved_by": "user_via_neo",
            "note": note
        })
        return result.get("ok", False) if result else False

    # ── Skill: OT Ingest (de la senzor pasiv) ────────────────────────────────

    def ingest_ot_reading(self, device: str, register: str, value: float,
                          protocol: str = "modbus", quality: str = "good") -> dict:
        """Trimite o valoare de proces capturată pasiv."""
        return self._post("/api/neo/ot-ingest", {
            "device": device,
            "register": register,
            "value": value,
            "protocol": protocol,
            "quality": quality,
            "timestamp": datetime.now(timezone.utc).isoformat()
        }) or {"ok": False}

    # ── Skill: Baseline ───────────────────────────────────────────────────────

    def get_baseline(self, device: str) -> dict:
        """Returnează baseline-ul ML pentru un device/protocol."""
        return self._get(f"/api/neo/baseline/{device}") or {}

    # ── Skill: Capabilities discovery ────────────────────────────────────────

    def discover_capabilities(self) -> dict:
        """Neo descoperă ce poate face NeoFlame. Util la instalare."""
        return self._get("/api/neo/capabilities") or {}

    # ── Monitor autonom (loop principal) ─────────────────────────────────────

    def _monitor_loop(self):
        log.info(f"Monitor pornit. Poll interval: {POLL_INTERVAL}s")
        last_status_check = 0

        while self._running:
            now = time.time()

            # Health check la fiecare 5 minute
            if now - last_status_check > 300:
                status = self.get_status()
                if not status.get("ok"):
                    self.notify("🔴 *NeoFlame OFFLINE!* Nu pot accesa API-ul. Verifică conexiunea Tailscale.")
                elif status.get("system_status") == "CRITICAL":
                    self.notify(f"🚨 *NeoFlame CRITICAL!*\n{status.get('critical',0)} incidente critice active!")
                last_status_check = now

            # Verificare alerte noi
            new_alerts = self.check_alerts()
            for alert in new_alerts:
                severity = alert.get("severity", "")
                msg = self._format_alert(alert)

                if alert.get("requires_approval"):
                    # Cere aprobarea userului
                    approval_msg = (
                        f"{msg}\n\n"
                        f"🔐 *Acțiune necesară!*\n"
                        f"Corecție automată disponibilă. Aprobi?\n"
                        f"Răspunde: `/da_{alert['id']}` sau `/nu_{alert['id']}`"
                    )
                    self.notify(approval_msg)
                    log.info(f"Alert #{alert['id']} ({severity}) — așteptăm aprobarea userului")

                elif alert.get("auto_correctable"):
                    # Tratează autonom, notifică user
                    log.info(f"Alert #{alert['id']} ({severity}) — tratare autonomă")
                    ok = self.approve_incident(alert["id"], note="auto-corrected by Neo")
                    if ok:
                        self.notify(
                            f"✅ *Auto-corecție aplicată*\n"
                            f"Incident #{alert['id']}: {alert.get('title')}\n"
                            f"Severity: {severity} — tratat autonom."
                        )
                    else:
                        self.notify(f"⚠️ *Auto-corecție eșuată* pentru incident #{alert['id']}")

                else:
                    # Simplu log, fără notificare
                    log.info(f"Alert #{alert['id']} ({severity}) — logat, nu necesită acțiune")

            time.sleep(POLL_INTERVAL)

    def start_monitor(self):
        """Pornește monitorul autonom în background thread."""
        if self._running:
            log.warning("Monitorul rulează deja!")
            return
        self._running = True
        t = threading.Thread(target=self._monitor_loop, daemon=True)
        t.start()
        log.info("Monitor NeoFlame pornit în background")
        return t

    def stop_monitor(self):
        """Oprește monitorul."""
        self._running = False
        log.info("Monitor NeoFlame oprit")


# ─── Installer check ──────────────────────────────────────────────────────────

def check_and_install_dependencies():
    """Verifică și instalează dependențele necesare."""
    import subprocess, sys
    deps = ["requests", "schedule"]
    missing = []
    for dep in deps:
        try:
            __import__(dep)
        except ImportError:
            missing.append(dep)

    if missing:
        print(f"[Install] Instalez dependențele: {', '.join(missing)}")
        subprocess.check_call([sys.executable, "-m", "pip", "install", *missing])
        print("[Install] ✅ Dependențe instalate cu succes!")
    else:
        print("[Install] ✅ Toate dependențele sunt deja instalate.")


def test_connection():
    """Testează conexiunea la NeoFlame. Rulează acest script direct pentru verificare."""
    print(f"\n🔌 Testez conexiunea la NeoFlame: {NEOFLAME_BASE}")
    skill = NeoFlameSkill()

    # Test 1: Status (fără auth)
    print("\n1️⃣  GET /api/neo/status (fără auth)...")
    status = skill.get_status()
    print(json.dumps(status, indent=2, default=str))

    # Test 2: Capabilities
    print("\n2️⃣  GET /api/neo/capabilities...")
    caps = skill.discover_capabilities()
    print(json.dumps(caps, indent=2, default=str))

    # Test 3: Alerts (cu auth)
    print("\n3️⃣  GET /api/neo/alerts (cu X-Neo-Key)...")
    alerts = skill._get("/api/neo/alerts")
    print(json.dumps(alerts, indent=2, default=str))

    if status.get("ok"):
        print(f"\n✅ Conexiune OK! NeoFlame este {status.get('system_status')}")
    else:
        print(f"\n❌ Conexiune EȘUATĂ. Verifică: {NEOFLAME_BASE} și rețeaua Tailscale.")


if __name__ == "__main__":
    check_and_install_dependencies()
    test_connection()
