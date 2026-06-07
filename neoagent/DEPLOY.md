# HermesAgent — Quick Deploy

# Instalare în 1 comandă pe orice mașină Linux

## Fără Docker (direct pe mașină)

```bash
pip3 install requests pymodbus
export HERMES_SERVER=http://192.168.1.200   # IP-ul HermesFlame
export HERMES_KEY=hermes-neoflame-secret-key-2026
export PROBE_ID=agent-vlan10-plc
export INTERVAL=30
python3 neoagent.py
```

## Cu Docker (recomandat)

```bash
docker run -d \
  --name neoagent \
  --network host \
  -e HERMES_SERVER=http://192.168.1.200 \
  -e HERMES_KEY=hermes-neoflame-secret-key-2026 \
  -e PROBE_ID=agent-vlan10 \
  -e INTERVAL=30 \
  --restart unless-stopped \
  neoagent:latest
```

## Ca serviciu systemd (permanent pe Linux)

```bash
# /etc/systemd/system/neoagent.service
[Unit]
Description=HermesAgent OT Probe
After=network.target

[Service]
Environment=HERMES_SERVER=http://192.168.1.200
Environment=HERMES_KEY=hermes-neoflame-secret-key-2026
Environment=PROBE_ID=agent-vlan10
ExecStart=/usr/bin/python3 /opt/neoagent/neoagent.py
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

## Cu Modbus polling activ

```bash
export MODBUS_TARGETS='[{"host":"192.168.1.10","unit":1,"registers":[0,1,2,3,4]},{"host":"192.168.1.11","unit":1,"registers":[0,1,2]}]'
```

## Hardware minim

- Raspberry Pi 4 (4GB RAM) — ~50€
- Mini PC Intel N100 — ~120€
- Container Docker pe orice mașină Linux existentă
