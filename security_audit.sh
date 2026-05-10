#!/bin/bash
# NeoFlame Security Audit Script - Tailscale & Port Exposure
# Focus: Utility, Security, Reliability

RED='\033[0-1;31m'
GREEN='\033[0-1;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${YELLOW}=== NeoFlame Critical Security Audit ===${NC}"
echo -e "Checking network exposure..."

# 1. Check for 0.0.0.0 exposure
EXPOSED_PORTS=$(ss -tulpn | grep "LISTEN" | grep "0.0.0.0")

if [ -z "$EXPOSED_PORTS" ]; then
    echo -e "${GREEN}[OK] No services exposed on 0.0.0.0 (Public)${NC}"
else
    echo -e "${RED}[WARNING] Services exposed on public interface (0.0.0.0):${NC}"
    echo "$EXPOSED_PORTS"
fi

# 2. Verify Tailscale IP binding
TAILSCALE_IP=$(tailscale ip -4)
if [ ! -z "$TAILSCALE_IP" ]; then
    echo -e "${GREEN}[OK] Tailscale is active (IP: $TAILSCALE_IP)${NC}"
    TS_LISTEN=$(ss -tulpn | grep "$TAILSCALE_IP")
    if [ ! -z "$TS_LISTEN" ]; then
        echo -e "${GREEN}[OK] Services listening on Tailscale interface:${NC}"
        echo "$TS_LISTEN"
    fi
else
    echo -e "${YELLOW}[INFO] Tailscale not detected on this interface.${NC}"
fi

# 3. Check for .env file permissions
if [ -f ".env" ]; then
    PERMS=$(stat -c "%a" .env)
    if [ "$PERMS" -le "644" ]; then
        echo -e "${GREEN}[OK] .env permissions are safe ($PERMS)${NC}"
    else
        echo -e "${RED}[CRITICAL] .env permissions too open ($PERMS). Recommended: 600${NC}"
    fi
fi

# 4. Check for Docker container status
echo -e "${YELLOW}Checking NeoFlame containers...${NC}"
docker compose -f docker-compose.prod.yml ps

echo -e "${YELLOW}=== Audit Complete ===${NC}"
