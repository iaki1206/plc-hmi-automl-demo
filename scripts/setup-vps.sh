#!/usr/bin/env bash
# ============================================================
# NeoFlame — One-shot VPS Setup Script
# Run once on the Hostinger server (as root or user with sudo)
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/iaki1206/plc-hmi-automl-demo/main/scripts/setup-vps.sh | bash
# ============================================================
set -euo pipefail

# ── Colors ──────────────────────────────────────────────────
RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; BLUE='\033[0;34m'; NC='\033[0m'
info()    { echo -e "${BLUE}[INFO]${NC}  $*"; }
success() { echo -e "${GREEN}[OK]${NC}    $*"; }
warn()    { echo -e "${YELLOW}[WARN]${NC}  $*"; }
error()   { echo -e "${RED}[ERROR]${NC} $*"; exit 1; }

echo ""
echo -e "${BLUE}╔══════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║   NeoFlame VPS Setup — Hostinger         ║${NC}"
echo -e "${BLUE}╚══════════════════════════════════════════╝${NC}"
echo ""

# ── 1. Configuration ─────────────────────────────────────────
REPO_URL="https://github.com/iaki1206/plc-hmi-automl-demo.git"
APP_DIR="$HOME/plc-hmi-automl-demo"
DOMAIN="${DOMAIN:-neoflame.tech}"
EMAIL="${EMAIL:-cristian.iacob@neoflame.tech}"

info "Domain: $DOMAIN"
info "SSL Email: $EMAIL"
info "App directory: $APP_DIR"
echo ""

# ── 2. System update + Docker ─────────────────────────────────
info "Updating system and installing Docker..."
apt-get update -qq && apt-get upgrade -y -qq
apt-get install -y -qq git curl ca-certificates gnupg lsb-release

if ! command -v docker &>/dev/null; then
  info "Installing Docker..."
  curl -fsSL https://get.docker.com | sh
  usermod -aG docker "$USER" || true
  success "Docker installed."
else
  success "Docker already installed: $(docker --version)"
fi

# ── 3. Docker Compose check ───────────────────────────────────
if ! docker compose version &>/dev/null; then
  info "Installing docker-compose plugin..."
  apt-get install -y -qq docker-compose-plugin
fi
success "Docker Compose: $(docker compose version --short)"

# ── 4. Clone / update repository ──────────────────────────────
if [ -d "$APP_DIR/.git" ]; then
  info "Repository already cloned — updating..."
  cd "$APP_DIR"
  git fetch origin main
  git reset --hard origin/main
  git clean -fd
  success "Repository updated."
else
  info "Cloning repository..."
  git clone "$REPO_URL" "$APP_DIR"
  success "Repository cloned to $APP_DIR"
fi

cd "$APP_DIR"

# ── 5. Generate .env if missing ────────────────────────────────
if [ ! -f .env ]; then
  info "Generating .env file with secure random values..."
  cp .env.example .env

  # Generate random passwords and secrets
  JWT_SECRET=$(openssl rand -hex 32)
  MYSQL_PASS=$(openssl rand -base64 20 | tr -dc 'a-zA-Z0-9' | head -c 20)
  MYSQL_ROOT_PASS=$(openssl rand -base64 20 | tr -dc 'a-zA-Z0-9' | head -c 20)

  # Replace values in .env
  sed -i "s|JWT_SECRET=.*|JWT_SECRET=${JWT_SECRET}|" .env
  sed -i "s|MYSQL_PASSWORD=.*|MYSQL_PASSWORD=${MYSQL_PASS}|" .env
  sed -i "s|MYSQL_ROOT_PASSWORD=.*|MYSQL_ROOT_PASSWORD=${MYSQL_ROOT_PASS}|" .env
  sed -i "s|DATABASE_URL=.*|DATABASE_URL=mysql://neoflame:${MYSQL_PASS}@db:3306/neoflame|" .env
  sed -i "s|DOMAIN=.*|DOMAIN=${DOMAIN}|" .env
  sed -i "s|EMAIL=.*|EMAIL=${EMAIL}|" .env
  # Allow access without OAuth for initial testing
  sed -i "s|ALLOW_INSECURE_NOAUTH=.*|ALLOW_INSECURE_NOAUTH=1|" .env
  sed -i "s|HOST=.*|HOST=0.0.0.0|" .env

  success ".env generated with secure random passwords."
  warn "Save these credentials (copy them now!):"
  echo ""
  echo -e "  ${YELLOW}JWT_SECRET${NC}          = $JWT_SECRET"
  echo -e "  ${YELLOW}MYSQL_PASSWORD${NC}      = $MYSQL_PASS"
  echo -e "  ${YELLOW}MYSQL_ROOT_PASSWORD${NC} = $MYSQL_ROOT_PASS"
  echo ""
else
  warn ".env already exists — NOT overwriting."
fi

# ── 6. Create backup directory ────────────────────────────────
mkdir -p "$APP_DIR/backups"
mkdir -p /var/log/caddy
chmod 755 /var/log/caddy

# ── 7. Start application ──────────────────────────────────────
info "Building and starting containers (may take 2-5 min)..."
docker compose -f docker-compose.prod.yml pull --quiet || true
docker compose -f docker-compose.prod.yml up -d --build

# ── 8. Wait for health check ──────────────────────────────────
info "Waiting for application to start..."
RETRIES=30
until curl -sf http://localhost:3000/health >/dev/null 2>&1 || [ $RETRIES -eq 0 ]; do
  sleep 5
  RETRIES=$((RETRIES - 1))
  echo -n "."
done
echo ""

if curl -sf http://localhost:3000/health >/dev/null 2>&1; then
  success "Application is running! Health check OK."
else
  warn "Health check not responding yet — check: docker logs neoflame-app"
fi

# ── 9. SSH key setup for GitHub Actions ───────────────────────
echo ""
info "Configuring SSH key for automated GitHub Actions deployment..."

SSH_KEY_PATH="$HOME/.ssh/id_ed25519_neoflame"
if [ ! -f "$SSH_KEY_PATH" ]; then
  ssh-keygen -t ed25519 -C "github-actions-neoflame-deploy" -f "$SSH_KEY_PATH" -N ""
  cat "$SSH_KEY_PATH.pub" >> "$HOME/.ssh/authorized_keys"
  chmod 600 "$HOME/.ssh/authorized_keys"
  success "SSH key generated."
else
  warn "SSH key already exists."
fi

# ── 10. Final output ──────────────────────────────────────────
VPS_IP=$(curl -sf https://api.ipify.org || echo "unknown")

echo ""
echo -e "${GREEN}╔══════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║         ✅  Setup complete!                          ║${NC}"
echo -e "${GREEN}╠══════════════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║${NC}  VPS IP:   ${YELLOW}${VPS_IP}${NC}"
echo -e "${GREEN}║${NC}  App URL:  ${YELLOW}http://${VPS_IP}:3000${NC} (until DNS propagates)"
echo -e "${GREEN}║${NC}  Final:    ${YELLOW}https://${DOMAIN}${NC}"
echo -e "${GREEN}╠══════════════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║  Add these secrets in GitHub → Settings →           ║${NC}"
echo -e "${GREEN}║  Secrets and variables → Actions:                   ║${NC}"
echo -e "${GREEN}╠══════════════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║${NC}  SSH_HOST        = ${YELLOW}${VPS_IP}${NC}"
echo -e "${GREEN}║${NC}  SSH_USER        = ${YELLOW}$(whoami)${NC}"
echo -e "${GREEN}║${NC}  SSH_PRIVATE_KEY = ${YELLOW}(see below)${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "${YELLOW}── SSH PRIVATE KEY (copy to GitHub Secret SSH_PRIVATE_KEY) ──${NC}"
cat "$SSH_KEY_PATH"
echo ""
echo -e "${YELLOW}── DNS: Add to Hostinger DNS Zone Editor ──${NC}"
echo -e "  A    @      ${VPS_IP}    TTL: auto"
echo -e "  A    www    ${VPS_IP}    TTL: auto"
echo ""
echo -e "${BLUE}Useful commands:${NC}"
echo "  docker compose -f docker-compose.prod.yml ps          # status"
echo "  docker compose -f docker-compose.prod.yml logs -f app # live logs"
echo "  docker compose -f docker-compose.prod.yml restart app # restart"
