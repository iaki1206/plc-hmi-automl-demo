# Connect a passive network sensor

NeoFlame runs on a hosted server, so it cannot see packets on an OT LAN by itself. Install the probe on a Linux machine that can receive a **SPAN/mirror port or network TAP** feed from the authorised monitoring network. Do not run it on a control device or use an active scan as a substitute.

The included `scripts/neoflame_sensor_probe.py` uses `tcpdump` in passive mode and sends packet metadata over HTTPS to NeoFlame. It does not upload packet payloads or PCAP files. Metadata includes timestamp, source/destination IP and port, protocol, and the packet length reported by tcpdump. Use an approved, read-only mirror/TAP and an organisation-approved BPF filter to limit the traffic collected.

## Configure the server

1. Generate a unique key on a trusted machine: `openssl rand -hex 32`.
2. Add it to the production `.env` on the NeoFlame host as `NEOFLAME_SENSOR_API_KEY=<generated-key>`.
3. Ensure the deployment's `app` container receives this environment variable, then redeploy/recreate the app container.
4. Check `https://neoflame.tech/api/sensor/v1/status`. Before the first probe upload it should report `configured: true` and `connected: false`.

Do not commit the key or paste it into the browser. Rotate it if it is exposed.

## Run the probe on the mirrored network

Install Python 3 and `tcpdump` from the Linux distribution's package manager. The capture process needs permission to read the selected interface (normally root or a narrowly scoped `CAP_NET_RAW` grant).

```sh
export NEOFLAME_SENSOR_API_KEY='the-same-generated-key'
sudo --preserve-env=NEOFLAME_SENSOR_API_KEY \
  python3 scripts/neoflame_sensor_probe.py \
  --interface eno1 \
  --sensor-id plant-a-passive-probe \
  --bpf 'tcp port 502 or tcp port 102 or tcp port 20000 or tcp port 4840'
```

Replace `eno1` with the mirror-facing interface. Choose the BPF filter with the network owner; the example covers common Modbus, S7, DNP3, and OPC-UA TCP ports and is not exhaustive. Confirm the probe reports it is capturing before checking the Live Traffic page. Stop it with Ctrl+C.

## What the first integration provides

- The Live Traffic page shows whether a probe has sent data in the last 30 seconds and lists recent sensor packet metadata separately from the browser simulation.
- Packets are stored with source `sensor`, so they can be distinguished from imported or legacy records.
- The probe only captures and forwards metadata. It does not retain payloads, decode full industrial commands, or run the TRK25/model detector on these packets yet. Those require a protocol-aware parsing and inference stage.
- Capture and upload only traffic you are authorised to monitor. Validate the filter and retention requirements with the site owner before enabling a probe.
