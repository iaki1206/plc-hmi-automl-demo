# Connect a passive network sensor

NeoFlame is hosted remotely and cannot see packets on an OT LAN by itself. Run a sensor probe on a Linux or Windows computer connected to an authorised SPAN/mirror port or network TAP. A normal office network connection, a cloud server, or the Hostinger server cannot see the plant traffic unless the network team routes a mirror feed to it. Do not run the probe on a PLC or use active scans as a substitute.

The probes passively capture matching packets and send metadata to NeoFlame over HTTPS. They do not upload packet payloads or save PCAP files. Metadata contains timestamp, source/destination IP and port, protocol, and packet length. Capture only traffic you are authorised to monitor, using a filter approved by the site/network owner.

## 1. Configure the NeoFlame server once

1. Generate a unique key on a trusted machine with `openssl rand -hex 32`.
2. Add it to the production `.env` on the NeoFlame host as `NEOFLAME_SENSOR_API_KEY=<generated-key>`.
3. Ensure the `app` container receives the variable, then recreate/redeploy that container.
4. Check `https://neoflame.tech/api/sensor/v1/status`. Before a probe connects, expect `configured: true` and `connected: false`.

Keep the key private. Do not commit it or paste it into chat, a ticket, or a command that will be saved in shell history. If exposed, replace the server key and update every probe using it.

## 2. Connect the monitoring computer

Ask the OT/network administrator to connect a dedicated computer NIC to a read-only SPAN/mirror port or network TAP. Ask them to mirror only the VLANs/ports needed. Identify the NIC connected to that feed. A computer's ordinary Ethernet/Wi-Fi adapter will not automatically see other devices' unicast traffic.

## Linux setup

On Ubuntu/Debian, install Python 3 and tcpdump:

```sh
sudo apt update
sudo apt install -y python3 tcpdump git
```

Get the project on the monitoring computer if it does not already have it:

```sh
git clone https://github.com/iaki1206/plc-hmi-automl-demo.git
cd plc-hmi-automl-demo
```

Find the interface connected to the mirror feed:

```sh
ip -br link
sudo tcpdump -D
```

Run the probe. Replace `enp3s0` with the correct interface. The script prompts for the API key without displaying it:

```sh
sudo python3 scripts/neoflame_sensor_probe.py \
  --interface enp3s0 \
  --sensor-id plant-a-passive-probe \
  --bpf 'tcp port 502 or tcp port 102 or tcp port 20000 or tcp port 4840'
```

Enter the key when prompted. Stop with Ctrl+C. The example filter covers common Modbus, S7, DNP3, and OPC-UA TCP ports; it is not exhaustive. Agree the actual filter with the network owner. If you use a shell environment variable instead of the hidden prompt, do not put the key directly in the command line or save it in shell history.

## Windows setup

Use the native Windows probe (no WSL required). Install Python 3 and Wireshark from the official [Wireshark downloads](https://www.wireshark.org/download.html). In the Wireshark installer, keep **TShark** and **Npcap** selected. Npcap supplies packet capture on Windows. Follow the installer prompts and reboot if it requests it. See the [Wireshark User's Guide](https://www.wireshark.org/docs/wsug_html/) and [Npcap Guide](https://npcap.com/guide/) for installation details.

1. Connect the Windows computer's Ethernet NIC to the authorised SPAN/mirror port or TAP.
2. Open **PowerShell as Administrator**. Packet capture permissions require elevation with the standard Npcap setup.
3. Download/clone the project, then enter its folder:

   ```powershell
   git clone https://github.com/iaki1206/plc-hmi-automl-demo.git
   cd plc-hmi-automl-demo
   ```

   If Git is not installed, download the repository ZIP from GitHub and extract it instead.
4. List capture interfaces and note the number/name for the mirror-facing NIC:

   ```powershell
   & 'C:\Program Files\Wireshark\tshark.exe' -D
   ```

5. Start the probe, replacing `2` with that interface number. It will ask for the sensor key with hidden input:

   ```powershell
   py -3 scripts\neoflame_sensor_probe_windows.py `
     --interface 2 `
     --sensor-id plant-a-passive-probe `
     --bpf 'tcp port 502 or tcp port 102 or tcp port 20000 or tcp port 4840'
   ```

   If `py -3` is unavailable, use `python` in its place. Stop capture with Ctrl+C. Keep the PowerShell window open while monitoring.

## 3. Confirm it is connected

The probe should report that passive capture has started. Open `https://neoflame.tech/api/sensor/v1/status`; after the first heartbeat it should show a connected probe. The Live Traffic page labels these as real sensor packets, separate from browser-generated simulation traffic. If no packets appear, confirm the mirror port is sending traffic, the selected interface is correct, the filter matches the site's protocols, the machine has internet access, and the server key is current.

## What this integration does

- Shows probe connectivity and recent sensor packet metadata in Live Traffic.
- Stores these records with source `sensor`, separate from simulation/imported data.
- Sends metadata only. It does not retain payloads or PCAP files, decode complete industrial commands, or run the TRK25/model detector on captured packets yet; those need a protocol-aware parsing and inference stage.
- Requires a mirror/TAP feed. Running the probe on the Hostinger web server does not make it see plant traffic; that server's interface is not the OT mirror port.
