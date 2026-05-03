# NeoAgent — Distributed OT Probe
# Instalare și rulare în orice rețea OT

FROM python:3.11-slim

WORKDIR /agent

# Dependencies
RUN pip install --no-cache-dir requests pymodbus==3.7.4

COPY neoagent.py .

# Default config via ENV — suprascrie cu -e
ENV NEO_SERVER=http://neoflame-server
ENV NEO_KEY=neo-neoflame-secret-key-2026
ENV PROBE_ID=neoagent-01
ENV NEO_IFACE=eth0
ENV INTERVAL=30

# Rulează în rețeaua host pentru acces la ARP real
CMD ["python3", "-u", "neoagent.py"]
