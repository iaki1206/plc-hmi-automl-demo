# NeoFlame Beacon (Linux)

The Beacon is a small, outbound-only Linux service for approved, local OT network discovery. It checks in to NeoFlame over HTTPS, receives one queued IP scan at a time, runs a bounded Nmap TCP connect scan on the plant-side host, and returns metadata. It does not install anything on a PLC, HMI, or other target device.

## Requirements

- A dedicated, supported Linux monitoring host on the plant network (Ubuntu/Debian recommended). Do not install the Beacon on a PLC, HMI, safety controller, or other production endpoint.
- Python 3.10 or newer, `curl`, and Nmap 7.x.
- Outbound DNS and HTTPS (TCP 443) from the Beacon host to `neoflame.tech`.
- Local network routing from the Beacon host to the specific approved target IP and the configured TCP ports. If remote, first provide a site-to-site VPN, an approved client VPN route, or Claroty XSA access that places the Beacon host on a permitted route. XSA can provide the administrative/remote access path; the Beacon itself still needs outbound HTTPS to NeoFlame.
- OT/network-owner approval for each target and scan window. Active probes can affect fragile equipment; validate the profile with the site team before production use.

No inbound firewall port or public IP is required for the Beacon. It does not create a VPN tunnel by itself.

## Install and enrol

1. Sign in to NeoFlame as an administrator and open **OT Network Topology → Beacon Scan**.
2. Enter a Beacon name and site, then select **Generate one-time install code**. Copy the Beacon ID and code. The code expires in 15 minutes and is shown once.
3. On the dedicated Linux monitoring host, install prerequisites:

   ```sh
   sudo apt-get update
   sudo apt-get install -y python3 curl nmap ca-certificates
   python3 --version
   nmap --version
   ```

4. Download the Beacon agent from the repository's `main` branch:

   ```sh
   curl -fsSLo neoflame_beacon.py https://raw.githubusercontent.com/iaki1206/plc-hmi-automl-demo/main/scripts/neoflame_beacon.py
   chmod 700 neoflame_beacon.py
   ```

5. Start it in a terminal, replacing the ID with the one displayed by NeoFlame:

   ```sh
   python3 ./neoflame_beacon.py --server https://neoflame.tech --beacon-id YOUR-BEACON-ID
   ```

   Paste the one-time code when prompted. Input is hidden. The agent exchanges it for a unique credential stored at `~/.config/neoflame/beacon.json` with owner-only permissions. Keep the process running. Do not paste the code into a command line, ticket, or shared log.

6. Return to **Beacon Scan**. The registered Beacon should show **Online** and **Nmap available**. The agent polls approximately every five seconds and sends a heartbeat every 15 seconds.

If the process stops, restart it with the same command and Beacon ID. The saved credential is reused. To move or retire a Beacon, revoke it in the application; revoked credentials no longer authenticate.

## Run an approved scan

1. Confirm the selected Beacon is online and that the target IP is reachable from that Linux host.
2. Enter one exact IPv4 or IPv6 address. This initial profile does not accept hostnames or CIDR ranges.
3. Confirm that you have site-owner authorisation and that the OT/network team has approved the target and timing.
4. Select **Queue OT basic scan** and follow the job status/results in the panel.

The `ot-basic` profile uses Nmap TCP connect mode (`-sT`) against this fixed port list: `21,22,23,80,102,443,502,2404,4840,20000,44818,47808`. It uses `-Pn`, no DNS resolution, open ports only, a 200 ms scan delay, one retry, and a 45-second host timeout. It does not run OS fingerprinting, service/version probes, NSE scripts, UDP scans, writes, or application protocol commands. No open ports means only that this limited profile found none; because host discovery is disabled, it does not establish that the target is offline.

The result is port/service metadata only. The Beacon does not upload packet payloads or capture general network traffic.

## Network checks and troubleshooting

- Check the host can resolve and reach `neoflame.tech` over HTTPS: `curl -I https://neoflame.tech/`.
- Check the agent host can route to the approved target and that local firewalls permit the profile's TCP ports. The application server cannot test this route for you.
- If NeoFlame shows **Offline**, inspect the agent terminal for TLS, DNS, proxy, or firewall errors. Ensure the host clock is correct and outbound HTTPS is allowed.
- If Nmap is not detected, install it and restart the agent.
- If the one-time code expires, generate a new one in NeoFlame. Do not reuse or share an enrolment code.

## Security and boundaries

The UI accepts only one syntactically valid unicast IP per job and requires an explicit authorisation acknowledgement. This is an operational guardrail, not proof of ownership. Scope and timing must be approved by the network owner. Start with a lab or test device and a maintenance window; do not assume every industrial device tolerates active probing.
