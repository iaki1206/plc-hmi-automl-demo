#!/usr/bin/env python3
"""Passively forward packet metadata from a Windows SPAN/TAP interface.

Requires Wireshark/TShark with Npcap. Packet contents are not written to a
capture file or uploaded. Run in an elevated PowerShell session.
"""

from __future__ import annotations

import argparse
import datetime as dt
import getpass
import ipaddress
import json
import os
import shutil
import socket
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit


DEFAULT_ENDPOINT = "https://neoflame.tech/api/sensor/v1/packets"
DEFAULT_BPF = "tcp port 502 or tcp port 102 or tcp port 20000 or tcp port 4840"
FIELD_COUNT = 11


def _first(*values: str) -> str:
    return next((value.strip() for value in values if value.strip()), "")


def parse_tshark_row(line: str) -> dict[str, Any] | None:
    """Convert one tab-separated TShark fields row into metadata only."""
    fields = line.rstrip("\r\n").split("\t")
    if len(fields) != FIELD_COUNT:
        return None

    timestamp, ipv4_src, ipv6_src, tcp_src, udp_src, ipv4_dst, ipv6_dst, tcp_dst, udp_dst, stack, size = fields
    source_ip = _first(ipv4_src, ipv6_src)
    destination_ip = _first(ipv4_dst, ipv6_dst)
    if not timestamp or not source_ip or not destination_ip:
        return None
    try:
        ipaddress.ip_address(source_ip)
        ipaddress.ip_address(destination_ip)
        captured_at = dt.datetime.fromtimestamp(
            float(timestamp), tz=dt.timezone.utc
        ).isoformat(timespec="milliseconds").replace("+00:00", "Z")
        packet_size = int(size) if size else None
    except (ValueError, OverflowError, OSError):
        return None

    layers = {layer.lower() for layer in stack.split(":")}
    protocol = next(
        (name for name in ("modbus", "s7comm", "dnp3", "profinet", "opcua") if name in layers),
        "tcp" if "tcp" in layers else "udp" if "udp" in layers else "other",
    )
    source_port = _first(tcp_src, udp_src)
    destination_port = _first(tcp_dst, udp_dst)
    return {
        "timestamp": captured_at,
        "sourceIp": source_ip,
        "destinationIp": destination_ip,
        "sourcePort": int(source_port) if source_port else None,
        "destinationPort": int(destination_port) if destination_port else None,
        "protocol": protocol,
        "packetSize": packet_size,
    }


def _post_json(url: str, api_key: str, body: dict[str, Any], timeout: int = 10) -> None:
    request = urllib.request.Request(
        url,
        data=json.dumps(body).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "Origin": "https://neoflame.tech",
            "User-Agent": "NeoFlame-Passive-Probe-Windows/1.0",
        },
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=timeout) as response:
        if response.status < 200 or response.status >= 300:
            raise RuntimeError(f"NeoFlame returned HTTP {response.status}")


def send_heartbeat(endpoint: str, api_key: str, probe_id: str) -> None:
    heartbeat_url = endpoint.rsplit("/", 1)[0] + "/heartbeat"
    _post_json(heartbeat_url, api_key, {"probeId": probe_id}, timeout=5)


def send_batch(endpoint: str, api_key: str, probe_id: str, packets: list[dict[str, Any]]) -> None:
    _post_json(endpoint, api_key, {"probeId": probe_id, "packets": packets})


def heartbeat_loop(endpoint: str, api_key: str, probe_id: str, stop: threading.Event) -> None:
    while not stop.is_set():
        try:
            send_heartbeat(endpoint, api_key, probe_id)
        except (OSError, urllib.error.URLError, RuntimeError) as error:
            print(f"Sensor heartbeat failed: {error}", file=sys.stderr)
        stop.wait(10)


def find_tshark(requested: str) -> str | None:
    found = shutil.which(requested)
    if found:
        return found
    common_path = Path(os.environ.get("ProgramFiles", r"C:\Program Files")) / "Wireshark" / "tshark.exe"
    return str(common_path) if common_path.is_file() else None


def run() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--interface", required=True, help="TShark interface number or NPF device name from tshark -D")
    parser.add_argument("--endpoint", default=DEFAULT_ENDPOINT)
    parser.add_argument("--sensor-id", default=socket.gethostname())
    parser.add_argument("--bpf", default=DEFAULT_BPF, help="BPF capture filter for authorised OT traffic")
    parser.add_argument("--batch-size", type=int, default=100)
    parser.add_argument("--flush-seconds", type=float, default=1.0)
    parser.add_argument("--tshark", default="tshark.exe")
    args = parser.parse_args()

    api_key = os.environ.get("NEOFLAME_SENSOR_API_KEY", "")
    if not api_key:
        api_key = getpass.getpass("NeoFlame sensor API key (input hidden): ")
    if not api_key:
        print("A sensor API key is required; refusing to start.", file=sys.stderr)
        return 2
    parsed_endpoint = urlsplit(args.endpoint)
    local_http = parsed_endpoint.scheme == "http" and parsed_endpoint.hostname in {"localhost", "127.0.0.1", "::1"}
    if parsed_endpoint.scheme != "https" and not local_http:
        print("Use HTTPS for non-local endpoints.", file=sys.stderr)
        return 2
    if not 1 <= args.batch_size <= 200 or args.flush_seconds <= 0:
        print("Batch size must be 1–200 and flush interval must be positive.", file=sys.stderr)
        return 2
    tshark = find_tshark(args.tshark)
    if not tshark:
        print("TShark was not found. Install Wireshark with TShark and Npcap.", file=sys.stderr)
        return 2

    command = [
        tshark, "-l", "-n", "-s", "128", "-i", args.interface, "-f", args.bpf,
        "-T", "fields",
        "-e", "frame.time_epoch", "-e", "ip.src", "-e", "ipv6.src",
        "-e", "tcp.srcport", "-e", "udp.srcport", "-e", "ip.dst", "-e", "ipv6.dst",
        "-e", "tcp.dstport", "-e", "udp.dstport", "-e", "frame.protocols", "-e", "frame.len",
        "-E", "separator=\t", "-E", "quote=n", "-E", "occurrence=f",
    ]
    print(f"Starting passive metadata capture on {args.interface}; payloads are not uploaded.", file=sys.stderr)
    try:
        process = subprocess.Popen(
            command, stdout=subprocess.PIPE, stderr=None, text=True,
            encoding="utf-8", errors="replace", bufsize=1,
        )
    except OSError as error:
        print(f"Could not start TShark: {error}", file=sys.stderr)
        return 1

    assert process.stdout is not None
    stop = threading.Event()
    heartbeat = threading.Thread(
        target=heartbeat_loop, args=(args.endpoint, api_key, args.sensor_id, stop), daemon=True
    )
    heartbeat.start()
    batch: list[dict[str, Any]] = []
    last_flush = time.monotonic()
    try:
        while True:
            line = process.stdout.readline()
            if not line and process.poll() is not None:
                break
            packet = parse_tshark_row(line) if line else None
            if packet:
                batch.append(packet)
            now = time.monotonic()
            if batch and (len(batch) >= args.batch_size or now - last_flush >= args.flush_seconds):
                try:
                    send_batch(args.endpoint, api_key, args.sensor_id, batch)
                    batch.clear()
                    last_flush = now
                except (OSError, urllib.error.URLError, RuntimeError) as error:
                    print(f"Packet upload failed; retaining metadata in memory: {error}", file=sys.stderr)
                    time.sleep(min(5, args.flush_seconds))
    except KeyboardInterrupt:
        print("Stopping capture…", file=sys.stderr)
        if process.poll() is None:
            process.terminate()
    finally:
        if batch:
            try:
                send_batch(args.endpoint, api_key, args.sensor_id, batch)
            except (OSError, urllib.error.URLError, RuntimeError) as error:
                print(f"Final packet upload failed: {error}", file=sys.stderr)
        stop.set()
        heartbeat.join(timeout=6)
        if process.poll() is None:
            process.terminate()
        process.wait(timeout=5)
    return 0


if __name__ == "__main__":
    raise SystemExit(run())
