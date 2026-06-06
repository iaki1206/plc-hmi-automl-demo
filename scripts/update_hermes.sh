#!/bin/bash
set -e

# ==========================================
# Auto-Update Script for Hermes Agent
# ==========================================
# Rulează acest script din rădăcina proiectului (sau prin cron pe VPS)
# crontab example: 0 3 * * 0 /var/www/neoflame/scripts/update_hermes.sh >> /var/log/update_hermes.log 2>&1

PROJECT_DIR=$(dirname $(dirname $(readlink -f $0)))
HERMES_DIR="$PROJECT_DIR/hermes-agent"

echo "[$(date -u +%Y%m%dT%H%M%SZ)] Începere actualizare Hermes Agent..."

cd "$HERMES_DIR"

# Salvează hash-ul commit-ului curent
CURRENT_COMMIT=$(git rev-parse HEAD)

# Preia ultimele modificări
git fetch origin main
LATEST_COMMIT=$(git rev-parse origin/main)

if [ "$CURRENT_COMMIT" = "$LATEST_COMMIT" ]; then
    echo "Hermes Agent este deja la ultima versiune ($CURRENT_COMMIT)."
else
    echo "Actualizare disponibilă! ($CURRENT_COMMIT -> $LATEST_COMMIT)"
    git pull origin main
    
    echo "Recompilare și relansare container Docker..."
    cd "$PROJECT_DIR"
    docker compose build hermes
    docker compose up -d hermes
    
    echo "Actualizare finalizată cu succes!"
fi
