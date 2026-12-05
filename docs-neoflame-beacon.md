# Install the NeoFlame Beacon (Ubuntu/Debian)

The Beacon is installed on a Linux monitoring computer that can reach the OT devices you are authorised to scan. It connects out to NeoFlame over HTTPS, receives scan jobs, runs Nmap locally, and sends back port metadata. It does not install software on PLCs, HMIs, or other targets, and it does not create a VPN.

## One-command install

1. In NeoFlame, open **OT Network Topology → Beacon Scan**.
2. Enter a name and site, then choose **Generate one-time install code**. Copy the install command and the one-time code.
3. On a dedicated Ubuntu or Debian monitoring host inside the target network, paste the install command into a terminal. It downloads Nmap and the Beacon, creates a restricted service account, and asks for the one-time code with hidden input. The code is not part of the command.
4. When the installer finishes, return to **Beacon Scan**. The Beacon should appear as **Online** with Nmap available.

The installer enables a `systemd` service so the Beacon starts on boot and restarts after a failure. It needs outbound DNS and HTTPS (TCP 443) to `neoflame.tech`, plus local routing from the host to the specific target IP and TCP ports. No inbound port or public IP is required.

Use a dedicated Linux monitoring host, not a PLC, HMI, safety controller, or other production endpoint. If the host is remote from the plant, the network team must provide an approved route, such as a site-to-site VPN or an authorised Claroty XSA path. The Beacon itself does not establish that route.

## Verify or remove the service

```sh
sudo systemctl status neoflame-beacon --no-pager
sudo journalctl -u neoflame-beacon -f
```

To stop and remove the service:

```sh
sudo systemctl disable --now neoflame-beacon
sudo rm /etc/systemd/system/neoflame-beacon.service
sudo systemctl daemon-reload
```

Then revoke that Beacon in NeoFlame. Removing the service does not delete its saved credential at `/var/lib/neoflame-beacon`; delete that directory only if you are retiring the host.

## Scan an approved IP

1. Select the online Beacon that has a route to the device.
2. Enter one exact IPv4 or IPv6 address. CIDR ranges and hostnames are not accepted by this profile.
3. Confirm the site owner and OT/network team have approved the target and timing, then choose **Queue OT basic scan**.
4. Follow the job status and returned results in the page.

The `ot-basic` profile uses Nmap TCP connect mode (`-sT`) against ports `21,22,23,80,102,443,502,2404,4840,20000,44818,47808`. It uses no DNS lookup, host discovery, OS detection, service/version probes, NSE scripts, UDP scans, writes, or application protocol commands. It applies a 200 ms scan delay, one retry, and a 45-second host timeout. It returns open-port/service metadata only; no packet payloads are uploaded. No matching open port does not prove that a device is offline.

Active probes can affect fragile industrial equipment. Get site approval, begin with a lab or test device, and use an approved maintenance window. The authorisation checkbox in NeoFlame is an operator acknowledgement, not proof of ownership.
