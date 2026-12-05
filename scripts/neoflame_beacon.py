#!/usr/bin/env python3
"""NeoFlame Beacon: outbound-only registration and bounded OT TCP discovery."""

from __future__ import annotations

import argparse
import getpass
import ipaddress
import json
import os
import platform
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any


VERSION = "1.0.0"
PROFILE_PORTS = "21,22,23,80,102,443,502,2404,4840,20000,44818,47808"
POLL_SECONDS = 5
HEARTBEAT_SECONDS = 15


def api_url(server: str, path: str) -> str:
    return server.rstrip("/") + "/api/beacon/v1/" + path.lstrip("/")


def request_json(
    server: str,
    path: str,
    payload: dict[str, Any] | None = None,
    token: str | None = None,
    timeout: int = 15,
) -> dict[str, Any]:
    parsed = urllib.parse.urlsplit(server)
    local_http = parsed.scheme == "http" and parsed.hostname in {"localhost", "127.0.0.1", "::1"}
    if parsed.scheme != "https" and not local_http:
        raise ValueError("Beacon requires HTTPS for non-local NeoFlame servers")
    origin = f"{parsed.scheme}://{parsed.netloc}"
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    headers = {
        "Accept": "application/json",
        "Origin": origin,
        "User-Agent": f"NeoFlame-Beacon/{VERSION}",
    }
    if data is not None:
        headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = f"Bearer {token}"
    request = urllib.request.Request(api_url(server, path), data=data, headers=headers)
    with urllib.request.urlopen(request, timeout=timeout) as response:
        if response.status < 200 or response.status >= 300:
            raise RuntimeError(f"NeoFlame returned HTTP {response.status}")
        response_body = response.read(1_000_001)
    if len(response_body) > 1_000_000:
        raise RuntimeError("NeoFlame response exceeded the size limit")
    return json.loads(response_body.decode("utf-8")) if response_body else {}


def config_path() -> Path:
    return Path(os.environ.get("NEOFLAME_BEACON_CONFIG", "~/.config/neoflame/beacon.json")).expanduser()


def save_config(path: Path, config: dict[str, str]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    os.chmod(path.parent, 0o700)
    fd, temporary_name = tempfile.mkstemp(prefix=".beacon-", dir=str(path.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as config_file:
            json.dump(config, config_file)
            config_file.write("\n")
        os.chmod(temporary_name, 0o600)
        os.replace(temporary_name, path)
        os.chmod(path, 0o600)
    finally:
        if os.path.exists(temporary_name):
            os.unlink(temporary_name)


def load_config(path: Path) -> dict[str, str] | None:
    try:
        config = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(config, dict) or not isinstance(config.get("token"), str):
            raise ValueError("Invalid Beacon configuration")
        return config
    except FileNotFoundError:
        return None


def enroll(args: argparse.Namespace, path: Path) -> dict[str, str]:
    if args.enrollment_token_stdin:
        token = sys.stdin.readline().strip()
    else:
        token = args.enrollment_token or getpass.getpass("One-time NeoFlame enrollment code (input hidden): ")
    if not token:
        raise ValueError("An enrollment code is required")
    response = request_json(args.server, "enroll", {
        "beaconId": args.beacon_id,
        "enrollmentToken": token,
        "hostname": socket.gethostname()[:255],
        "platform": f"{platform.system()} {platform.release()}"[:64],
        "version": VERSION,
        "nmapAvailable": shutil.which("nmap") is not None,
    })
    if response.get("ok") is not True or not isinstance(response.get("token"), str):
        raise RuntimeError("NeoFlame did not return Beacon credentials")
    config = {"server": args.server.rstrip("/"), "beaconId": response["beaconId"], "token": response["token"]}
    save_config(path, config)
    print(f"Beacon enrolled as {response['beaconId']}; credential saved to {path}", file=sys.stderr)
    return config


def parse_nmap_xml(xml_text: str, target_ip: str, duration_ms: int) -> dict[str, Any]:
    root = ET.fromstring(xml_text)
    host = root.find("host")
    open_ports: list[dict[str, Any]] = []
    if host is not None:
        ports_element = host.find("ports")
        if ports_element is not None:
            for port in ports_element.findall("port"):
                state = port.find("state")
                if state is None or state.get("state") != "open":
                    continue
                service = port.find("service")
                item: dict[str, Any] = {
                    "port": int(port.get("portid", "0")),
                    "protocol": port.get("protocol", "tcp"),
                }
                if service is not None:
                    for field in ("name", "product", "version"):
                        if service.get(field):
                            item[{"name": "service"}.get(field, field)] = service.get(field, "")[:128]
                open_ports.append(item)
    return {
        "targetIp": target_ip,
        # -Pn intentionally skips host discovery; no open port means reachability is unknown.
        "hostState": "up" if open_ports else "unknown",
        "openPorts": open_ports,
        "durationMs": max(0, min(duration_ms, 120_000)),
    }


def scan_target(target_ip: str, profile: str, nmap_path: str | None = None) -> dict[str, Any]:
    address = ipaddress.ip_address(target_ip)
    if address.is_unspecified or address.is_multicast or address.is_loopback:
        raise ValueError("Beacon will only scan a unicast address other than loopback")
    if profile != "ot-basic":
        raise ValueError("Unsupported scan profile")
    binary = nmap_path or shutil.which("nmap")
    if not binary:
        raise RuntimeError("Nmap is not installed on this Beacon")
    command = [
        binary,
        "-sT", "-Pn", "-n", "--open",
        "--max-retries", "1",
        "--scan-delay", "200ms",
        "--host-timeout", "45s",
        "-p", PROFILE_PORTS,
        "-oX", "-",
        str(address),
    ]
    started = time.monotonic()
    completed = subprocess.run(command, capture_output=True, text=True, timeout=60, check=False)
    if completed.returncode != 0:
        message = (completed.stderr or "Nmap scan failed").strip()[:500]
        raise RuntimeError(message)
    return parse_nmap_xml(completed.stdout, str(address), int((time.monotonic() - started) * 1000))


def run() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--server", default="https://neoflame.tech")
    parser.add_argument("--beacon-id", required=True)
    parser.add_argument("--enrollment-token", help=argparse.SUPPRESS)
    parser.add_argument("--enrollment-token-stdin", action="store_true", help=argparse.SUPPRESS)
    parser.add_argument("--poll-seconds", type=int, default=POLL_SECONDS)
    parser.add_argument("--nmap", default=None)
    args = parser.parse_args()
    if not 2 <= args.poll_seconds <= 60:
        parser.error("--poll-seconds must be between 2 and 60")

    path = config_path()
    try:
        config = load_config(path)
        if config is None:
            config = enroll(args, path)
        if config.get("beaconId") != args.beacon_id:
            raise ValueError("Configured Beacon ID does not match --beacon-id")
        server = config["server"]
        token = config["token"]
    except (OSError, ValueError, RuntimeError, urllib.error.URLError) as error:
        print(f"Beacon setup failed: {error}", file=sys.stderr)
        return 2

    print(f"NeoFlame Beacon online as {args.beacon_id}; polling over outbound HTTPS", file=sys.stderr)
    last_heartbeat = 0.0
    while True:
        now = time.monotonic()
        try:
            if now - last_heartbeat >= HEARTBEAT_SECONDS:
                request_json(server, "heartbeat", {
                    "hostname": socket.gethostname()[:255],
                    "platform": f"{platform.system()} {platform.release()}"[:64],
                    "version": VERSION,
                    "nmapAvailable": shutil.which(args.nmap or "nmap") is not None,
                }, token=token, timeout=10)
                last_heartbeat = now
            response = request_json(server, "jobs/next", token=token, timeout=10)
            job = response.get("job")
            if job:
                job_id = job.get("id", "")
                print(f"Running authorised OT scan job {job_id} for {job.get('targetIp', '?')}", file=sys.stderr)
                try:
                    result = scan_target(job["targetIp"], job["profile"], args.nmap)
                    request_json(server, f"jobs/{job_id}/result", {
                        "status": "completed", "result": result,
                    }, token=token, timeout=15)
                except Exception as scan_error:
                    request_json(server, f"jobs/{job_id}/result", {
                        "status": "failed", "error": str(scan_error)[:500],
                    }, token=token, timeout=15)
                print(f"Scan job {job_id} reported to NeoFlame", file=sys.stderr)
                continue
        except (OSError, ValueError, RuntimeError, urllib.error.URLError, json.JSONDecodeError) as error:
            print(f"Beacon connection/scan error: {error}", file=sys.stderr)
        time.sleep(args.poll_seconds)


if __name__ == "__main__":
    raise SystemExit(run())
