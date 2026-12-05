#!/usr/bin/env bash
set -euo pipefail

server=""
beacon_id=""
while (($#)); do
  case "$1" in
    --server) server="${2:-}"; shift 2 ;;
    --beacon-id) beacon_id="${2:-}"; shift 2 ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
  esac
done

if [[ "$(id -u)" -ne 0 ]]; then
  echo "Run this installer with sudo." >&2
  exit 1
fi
if [[ ! "$server" =~ ^https://[A-Za-z0-9.-]+(:[0-9]{1,5})?$ ]]; then
  echo "Use --server https://your-neoflame-host (HTTPS only)." >&2
  exit 2
fi
if [[ ! "$beacon_id" =~ ^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$ ]]; then
  echo "Use the Beacon ID shown in NeoFlame." >&2
  exit 2
fi
if [[ ! -r /etc/os-release ]]; then
  echo "Cannot identify this Linux distribution; Ubuntu/Debian is required by this installer." >&2
  exit 1
fi
. /etc/os-release
if [[ "${ID:-}" != "ubuntu" && "${ID:-}" != "debian" ]]; then
  echo "This quick installer supports Ubuntu and Debian." >&2
  exit 1
fi

apt-get update
DEBIAN_FRONTEND=noninteractive apt-get install -y python3 nmap curl ca-certificates

if ! id neoflame-beacon >/dev/null 2>&1; then
  useradd --system --home-dir /var/lib/neoflame-beacon --create-home --shell /usr/sbin/nologin neoflame-beacon
fi
install -d -o root -g root -m 0755 /opt/neoflame-beacon
install -d -o neoflame-beacon -g neoflame-beacon -m 0700 /var/lib/neoflame-beacon/.config/neoflame
agent_tmp="$(mktemp)"
trap 'rm -f "$agent_tmp"' EXIT
curl --fail --silent --show-error --location \
  "https://raw.githubusercontent.com/iaki1206/plc-hmi-automl-demo/main/scripts/neoflame_beacon.py" \
  --output "$agent_tmp"
install -o root -g root -m 0755 "$agent_tmp" /opt/neoflame-beacon/neoflame_beacon.py

config="/var/lib/neoflame-beacon/.config/neoflame/beacon.json"
if [[ ! -s "$config" ]]; then
  if [[ ! -r /dev/tty ]]; then
    echo "An interactive terminal is required to enter the one-time code." >&2
    exit 1
  fi
  printf 'Paste the one-time NeoFlame code (input hidden): ' >/dev/tty
  IFS= read -r -s enrollment_token </dev/tty
  printf '\n' >/dev/tty
  if [[ -z "$enrollment_token" ]]; then
    echo "No enrolment code entered." >&2
    exit 1
  fi
  if ! printf '%s\n' "$enrollment_token" | runuser -u neoflame-beacon -- env \
    HOME=/var/lib/neoflame-beacon \
    NEOFLAME_BEACON_CONFIG="$config" \
    /usr/bin/python3 /opt/neoflame-beacon/neoflame_beacon.py \
    --server "$server" --beacon-id "$beacon_id" --enrollment-token-stdin; then
    unset enrollment_token
    echo "Beacon enrolment failed. Generate a fresh code in NeoFlame and run the installer again." >&2
    exit 1
  fi
  unset enrollment_token
fi
saved_beacon_id="$(/usr/bin/python3 -c 'import json,sys; print(json.load(open(sys.argv[1], encoding="utf-8")).get("beaconId", ""))' "$config")"
if [[ "$saved_beacon_id" != "$beacon_id" ]]; then
  echo "This host already has a different Beacon identity. Revoke/retire it before installing another Beacon here." >&2
  exit 1
fi

cat > /etc/systemd/system/neoflame-beacon.service <<UNIT
[Unit]
Description=NeoFlame on-premise OT Beacon
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=neoflame-beacon
Group=neoflame-beacon
Environment=HOME=/var/lib/neoflame-beacon
Environment=NEOFLAME_BEACON_CONFIG=/var/lib/neoflame-beacon/.config/neoflame/beacon.json
ExecStart=/usr/bin/python3 /opt/neoflame-beacon/neoflame_beacon.py --server $server --beacon-id $beacon_id
Restart=always
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/var/lib/neoflame-beacon

[Install]
WantedBy=multi-user.target
UNIT

systemctl daemon-reload
systemctl enable neoflame-beacon.service
if systemctl is-active --quiet neoflame-beacon.service; then
  systemctl restart neoflame-beacon.service
else
  systemctl start neoflame-beacon.service
fi
printf '\nNeoFlame Beacon installed and started.\n'
printf 'Check status with: sudo systemctl status neoflame-beacon --no-pager\n'
printf 'View logs with:   sudo journalctl -u neoflame-beacon -f\n'
printf 'Return to NeoFlame → OT Network Topology → Beacon Scan and wait for Online.\n'
