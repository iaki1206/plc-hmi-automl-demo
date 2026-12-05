#!/usr/bin/env python3
"""Passively forward packet metadata from a Linux SPAN/TAP interface to NeoFlame.

Packet payloads are never printed, queued, or uploaded. Requires tcpdump and
NEOFLAME_SENSOR_API_KEY in the environment. Capture is receive-only.
"""

from __future__ import annotations

import argparse
import datetime as dt
import ipaddress
import json
import os
import re
import socket
import subprocess
import sys
import threading
import time
from urllib.parse import urlsplit
import urllib.error
import urllib.request
from typing import Any


LINE_RE = re.compile(
    r"^(?P<timestamp>\d+(?:\.\d+)?)\s+IP6?\s+"
    r"(?P<source>\S+)\s+>\s+(?P<destination>[^:]+):\s*(?P<details>.*)$"
)
LENGTH_RE = re.compile(r"\blength\s+(\d+)\b", re.IGNORECASE)


def split_endpoint(value: str) -> tuple[str, int | None]:
    value = value.strip()
    if value.startswith("[") and "]" in value:
        closing = value.rfind("]")
        address = value[1:closing]
        suffix = value[closing + 1 :]
        if suffix.startswith(".") and suffix[1:].isdigit():
            return address, int(suffix[1:])
        return address, None

    try:
        ipaddress.ip_address(value)
        return value, None
    except ValueError:
        pass
    address, separator, possible_port = value.rpartition(".")
    if separator and possible_port.isdigit():
        try:
            ipaddress.ip_address(address)
            return address, int(possible_port)
        except ValueError:
            pass
    return value, None


def parse_tcpdump_line(line: str) -> dict[str, Any] | None:
    match = LINE_RE.match(line.strip())
    if not match:
        return None

    source_ip, source_port = split_endpoint(match.group("source"))
    destination_ip, destination_port = split_endpoint(match.group("destination"))
    details = match.group("details")
    upper_details = details.upper()
    if "FLAGS [" in upper_details or upper_details.startswith("TCP"):
        protocol = "tcp"
    elif "UDP" in upper_details:
        protocol = "udp"
    elif "ICMP6" in upper_details or "ICMPV6" in upper_details:
        protocol = "icmp6"
    elif "ICMP" in upper_details:
        protocol = "icmp"
    else:
        protocol = "other"

    length_match = LENGTH_RE.search(details)
    captured_at = dt.datetime.fromtimestamp(
        float(match.group("timestamp")), tz=dt.timezone.utc
    ).isoformat(timespec="milliseconds").replace("+00:00", "Z")

    return {
        "timestamp": captured_at,
        "sourceIp": source_ip,
        "destinationIp": destination_ip,
        "sourcePort": source_port,
        "destinationPort": destination_port,
        "protocol": protocol,
        "packetSize": int(length_match.group(1)) if length_match else None,
    }


def send_batch(endpoint: str, api_key: str, probe_id: str, packets: list[dict[str, Any]]) -> None:
    payload = json.dumps({"probeId": probe_id, "packets": packets}).encode("utf-8")
    request = urllib.request.Request(
        endpoint,
        data=payload,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "Origin": "https://neoflame.tech",
            "User-Agent": "NeoFlame-Passive-Probe/1.0",
        },
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=10) as response:
        if response.status < 200 or response.status >= 300:
            raise RuntimeError(f"NeoFlame returned HTTP {response.status}")


def send_heartbeat(endpoint: str, api_key: str, probe_id: str) -> None:
    heartbeat_url = endpoint.rsplit("/", 1)[0] + "/heartbeat"
    payload = json.dumps({"probeId": probe_id}).encode("utf-8")
    request = urllib.request.Request(
        heartbeat_url,
        data=payload,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "Origin": "https://neoflame.tech",
            "User-Agent": "NeoFlame-Passive-Probe/1.0",
        },
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=5) as response:
        if response.status < 200 or response.status >= 300:
            raise RuntimeError(f"NeoFlame returned HTTP {response.status}")


def heartbeat_loop(endpoint: str, api_key: str, probe_id: str, stop: threading.Event) -> None:
    while not stop.is_set():
        try:
            send_heartbeat(endpoint, api_key, probe_id)
        except (OSError, urllib.error.URLError, RuntimeError) as error:
            print(f"Sensor heartbeat failed: {error}", file=sys.stderr)
        stop.wait(10)


def run() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--interface", required=True, help="Linux capture interface, e.g. eno1")
    parser.add_argument(
        "--endpoint",
        default="https://neoflame.tech/api/sensor/v1/packets",
        help="NeoFlame sensor packet endpoint (HTTPS recommended)",
    )
    parser.add_argument("--sensor-id", default=socket.gethostname())
    parser.add_argument("--bpf", default="ip or ip6", help="tcpdump BPF filter; restrict to authorised OT traffic")
    parser.add_argument("--batch-size", type=int, default=100)
    parser.add_argument("--flush-seconds", type=float, default=1.0)
    parser.add_argument("--tcpdump", default="tcpdump", help="tcpdump executable path")
    args = parser.parse_args()

    api_key = os.environ.get("NEOFLAME_SENSOR_API_KEY", "")
    if not api_key:
        print("NEOFLAME_SENSOR_API_KEY is required; refusing to start.", file=sys.stderr)
        return 2
    parsed_endpoint = urlsplit(args.endpoint)
    is_local_http = parsed_endpoint.scheme == "http" and parsed_endpoint.hostname in {
        "localhost",
        "127.0.0.1",
        "::1",
    }
    if parsed_endpoint.scheme != "https" and not is_local_http:
        print("Use HTTPS for non-local endpoints.", file=sys.stderr)
        return 2
    if not 1 <= args.batch_size <= 200 or args.flush_seconds <= 0:
        print("Batch size must be 1–200 and flush interval must be positive.", file=sys.stderr)
        return 2

    command = [
        args.tcpdump,
        "-l",
        "-nn",
        "-p",
        "-q",
        "-tt",
        "-s",
        "128",
        "-i",
        args.interface,
        args.bpf,
    ]
    print(
        f"Starting passive metadata capture on {args.interface}; payloads are not sent. Press Ctrl+C to stop.",
        file=sys.stderr,
    )
    try:
        process = subprocess.Popen(
            command,
            stdout=subprocess.PIPE,
            stderr=None,
            text=True,
            bufsize=1,
        )
    except OSError as error:
        print(f"Could not start tcpdump: {error}", file=sys.stderr)
        return 1

    assert process.stdout is not None
    heartbeat_stop = threading.Event()
    heartbeat_thread = threading.Thread(
        target=heartbeat_loop,
        args=(args.endpoint, api_key, args.sensor_id, heartbeat_stop),
        daemon=True,
    )
    heartbeat_thread.start()
    batch: list[dict[str, Any]] = []
    last_flush = time.monotonic()
    dropped = 0
    try:
        while True:
            line = process.stdout.readline()
            if not line and process.poll() is not None:
                break
            packet = parse_tcpdump_line(line) if line else None
            if packet:
                batch.append(packet)
                if len(batch) > 2000:
                    batch.pop(0)
                    dropped += 1

            now = time.monotonic()
            if batch and (len(batch) >= args.batch_size or now - last_flush >= args.flush_seconds):
                try:
                    send_batch(args.endpoint, api_key, args.sensor_id, batch)
                    batch.clear()
                    last_flush = now
                except (OSError, urllib.error.URLError, RuntimeError) as error:
                    print(f"Upload failed; retaining buffered metadata: {error}", file=sys.stderr)
                    time.sleep(min(5, args.flush_seconds))

        if batch:
            send_batch(args.endpoint, api_key, args.sensor_id, batch)
    except KeyboardInterrupt:
        print("Stopping capture…", file=sys.stderr)
        if process.poll() is None:
            process.terminate()
        if batch:
            try:
                send_batch(args.endpoint, api_key, args.sensor_id, batch)
            except Exception as error:  # report final delivery failure without printing secrets
                print(f"Final upload failed: {error}", file=sys.stderr)
    finally:
        heartbeat_stop.set()
        heartbeat_thread.join(timeout=6)
        if process.poll() is None:
            process.terminate()
        process.wait(timeout=5)

    if dropped:
        print(f"Warning: dropped {dropped} oldest buffered packets during an extended outage.", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(run())
