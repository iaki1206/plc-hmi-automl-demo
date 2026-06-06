#!/bin/bash
set -e

# ==========================================
# Auto-Update Script for Hermes Agent
# ==========================================
# Acest script este acum rulat automat din containerul "hermes-updater"

PROJECT_DIR="/app"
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
