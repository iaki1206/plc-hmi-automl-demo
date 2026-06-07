#!/bin/bash
set -e

# ==========================================
# Auto-Update Script for Hermes Agent
# ==========================================
# This script is now automatically run from the "hermes-updater" container

PROJECT_DIR="/app"
HERMES_DIR="$PROJECT_DIR/hermes-agent"

echo "[$(date -u +%Y%m%dT%H%M%SZ)] Starting Hermes Agent update..."

cd "$HERMES_DIR"

# Save current commit hash
CURRENT_COMMIT=$(git rev-parse HEAD)

# Fetch latest changes
git fetch origin main
LATEST_COMMIT=$(git rev-parse origin/main)

if [ "$CURRENT_COMMIT" = "$LATEST_COMMIT" ]; then
    echo "Hermes Agent is already at the latest version ($CURRENT_COMMIT)."
else
    echo "Update available! ($CURRENT_COMMIT -> $LATEST_COMMIT)"
    git pull origin main
    
    echo "Rebuilding and restarting Docker container..."
    cd "$PROJECT_DIR"
    docker compose build hermes
    docker compose up -d hermes
    
    echo "Update completed successfully!"
fi
