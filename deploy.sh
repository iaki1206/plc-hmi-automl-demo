#!/usr/bin/env bash
# ============================================================
# NeoFlame — Automated Deploy Script
# Usage on VPS:
#   curl -fsSL https://raw.githubusercontent.com/iaki1206/plc-hmi-automl-demo/main/deploy.sh | bash
# ============================================================
set -e

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; CYAN='\033[0;36m'; NC='\033[0m'
info()    { echo -e "${CYAN}[NeoFlame]${NC} $*"; }
success() { echo -e "${GREEN}[OK]${NC} $*"; }
warn()    { echo -e "${YELLOW}[WARN]${NC} $*"; }
die()     { echo -e "${RED}[ERR]${NC} $*"; exit 1; }

PROJECT_DIR="/root/plc-hmi-automl-demo"
REPO_SSH="git@github.com:iaki1206/plc-hmi-automl-demo.git"
SSH_KEY="$HOME/.ssh/github_neoflame"

info "=== NeoFlame Deploy Script ==="
echo ""

# ── Step 1: SSH key setup ────────────────────────────────────────────────────
if [ ! -f "$SSH_KEY" ]; then
  info "Generating SSH key for GitHub..."
  ssh-keygen -t ed25519 -C "neoflame-vps-deploy" -f "$SSH_KEY" -N ""
  success "SSH key generated."
fi

PUB_KEY=$(cat "${SSH_KEY}.pub")

# Configure SSH agent
eval "$(ssh-agent -s)" > /dev/null 2>&1
ssh-add "$SSH_KEY" 2>/dev/null

# Configure SSH for github.com
mkdir -p ~/.ssh
cat > ~/.ssh/config_github_neoflame << EOF
Host github.com
  HostName github.com
  User git
  IdentityFile $SSH_KEY
  StrictHostKeyChecking no
EOF

# ── Step 2: Test GitHub SSH connection ───────────────────────────────────────
info "Testing GitHub SSH connection..."
if ssh -i "$SSH_KEY" -o StrictHostKeyChecking=no -o BatchMode=yes git@github.com 2>&1 | grep -q "successfully authenticated"; then
  success "GitHub SSH already configured!"
else
  echo ""
  echo -e "${YELLOW}══════════════════════════════════════════════════════════${NC}"
  echo -e "${YELLOW} ACTION REQUIRED — Add this SSH key to GitHub:${NC}"
  echo -e "${YELLOW}══════════════════════════════════════════════════════════${NC}"
  echo ""
  echo "$PUB_KEY"
  echo ""
  echo -e "${YELLOW} → Go to: https://github.com/settings/ssh/new${NC}"
  echo -e "${YELLOW} → Title: neoflame-vps${NC}"
  echo -e "${YELLOW} → Paste the key above → Save${NC}"
  echo ""
  read -p "Press ENTER after adding the key to GitHub... " _

  # Retry
  if ssh -i "$SSH_KEY" -o StrictHostKeyChecking=no -o BatchMode=yes git@github.com 2>&1 | grep -q "successfully authenticated"; then
    success "GitHub SSH connection verified!"
  else
    warn "SSH not verified — continuing anyway (may fail on pull)"
  fi
fi

# ── Step 3: Git pull ──────────────────────────────────────────────────────────
if [ -d "$PROJECT_DIR/.git" ]; then
  info "Setting remote to SSH and pulling latest code..."
  cd "$PROJECT_DIR"
  GIT_SSH_COMMAND="ssh -i $SSH_KEY -o StrictHostKeyChecking=no" git remote set-url origin "$REPO_SSH"
  GIT_SSH_COMMAND="ssh -i $SSH_KEY -o StrictHostKeyChecking=no" git pull origin main
  success "Code updated!"
else
  warn "Project not found at $PROJECT_DIR — cloning fresh..."
  GIT_SSH_COMMAND="ssh -i $SSH_KEY -o StrictHostKeyChecking=no" git clone "$REPO_SSH" "$PROJECT_DIR"
  cd "$PROJECT_DIR"
  success "Cloned successfully!"
fi

# ── Step 4: Verify nmap ───────────────────────────────────────────────────────
info "Verifying nmap inside Docker container..."
if docker exec neoflame-app which nmap 2>/dev/null; then
  success "nmap found inside container!"
else
  warn "nmap not in container — installing..."
  docker exec neoflame-app sh -c "apt-get update -qq && apt-get install -y nmap 2>&1 | tail -3" || \
  docker exec neoflame-app sh -c "apk add --no-cache nmap 2>&1 | tail -3" || \
  warn "Could not install nmap in container — will use host nmap via Dockerfile rebuild"
fi

# ── Step 5: Rebuild + restart app container ───────────────────────────────────
info "Rebuilding NeoFlame app container (DB + Caddy stay up)..."
cd "$PROJECT_DIR"
docker compose build app 2>&1 | tail -10
docker compose stop app || true
docker compose rm -f app || true
docker ps -a --filter "name=neoflame-app" -q | xargs -r docker rm -f || true
docker compose up -d app
success "Container restarted!"

# ── Step 6: Health check ──────────────────────────────────────────────────────
info "Waiting for NeoFlame to be healthy..."
sleep 5
for i in {1..10}; do
  STATUS=$(curl -s http://localhost:3000/api/neo/status 2>/dev/null || echo "")
  if echo "$STATUS" | grep -q '"ok":true'; then
    echo ""
    success "NeoFlame is UP and HEALTHY:"
    echo "$STATUS" | python3 -m json.tool 2>/dev/null || echo "$STATUS"
    break
  fi
  echo -n "."
  sleep 3
done

echo ""
info "=== Deploy complete ==="
echo -e "${GREEN}  https://neoflame.tech${NC}"
echo ""
