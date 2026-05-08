#!/usr/bin/env bash
# ============================================================
# NeoFlame — One-shot VPS Setup Script
# Rulează o singură dată pe serverul Hostinger (ca root sau user cu sudo)
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/iaki1206/plc-hmi-automl-demo/main/scripts/setup-vps.sh | bash
# ============================================================
set -euo pipefail

# ── Culori ──────────────────────────────────────────────────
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

# ── 1. Variabile de configurare ──────────────────────────────
REPO_URL="https://github.com/iaki1206/plc-hmi-automl-demo.git"
APP_DIR="$HOME/plc-hmi-automl-demo"
DOMAIN="${DOMAIN:-neoflame.tech}"
EMAIL="${EMAIL:-admin@neoflame.tech}"

info "Domeniu: $DOMAIN"
info "Email SSL: $EMAIL"
info "Director: $APP_DIR"
echo ""

# ── 2. Update sistem + Docker ────────────────────────────────
info "Actualizez sistemul și instalez Docker..."
apt-get update -qq && apt-get upgrade -y -qq
apt-get install -y -qq git curl ca-certificates gnupg lsb-release

if ! command -v docker &>/dev/null; then
  info "Instalez Docker..."
  curl -fsSL https://get.docker.com | sh
  usermod -aG docker "$USER" || true
  success "Docker instalat."
else
  success "Docker deja instalat: $(docker --version)"
fi

# ── 3. Verificare docker compose ────────────────────────────
if ! docker compose version &>/dev/null; then
  info "Instalez docker-compose plugin..."
  apt-get install -y -qq docker-compose-plugin
fi
success "Docker Compose: $(docker compose version --short)"

# ── 4. Clonare / actualizare repo ───────────────────────────
if [ -d "$APP_DIR/.git" ]; then
  info "Repo deja clonat — actualizez..."
  cd "$APP_DIR"
  git fetch origin main
  git reset --hard origin/main
  git clean -fd
  success "Repo actualizat."
else
  info "Clonez repo-ul..."
  git clone "$REPO_URL" "$APP_DIR"
  success "Repo clonat în $APP_DIR"
fi

cd "$APP_DIR"

# ── 5. Generare .env dacă nu există ─────────────────────────
if [ ! -f .env ]; then
  info "Generez fișierul .env cu valori sigure..."
  cp .env.example .env

  # Generare parole și secrete random
  JWT_SECRET=$(openssl rand -hex 32)
  MYSQL_PASS=$(openssl rand -base64 20 | tr -dc 'a-zA-Z0-9' | head -c 20)
  MYSQL_ROOT_PASS=$(openssl rand -base64 20 | tr -dc 'a-zA-Z0-9' | head -c 20)

  # Înlocuire valori în .env
  sed -i "s|JWT_SECRET=.*|JWT_SECRET=${JWT_SECRET}|" .env
  sed -i "s|MYSQL_PASSWORD=.*|MYSQL_PASSWORD=${MYSQL_PASS}|" .env
  sed -i "s|MYSQL_ROOT_PASSWORD=.*|MYSQL_ROOT_PASSWORD=${MYSQL_ROOT_PASS}|" .env
  sed -i "s|DATABASE_URL=.*|DATABASE_URL=mysql://neoflame:${MYSQL_PASS}@db:3306/neoflame|" .env
  sed -i "s|DOMAIN=.*|DOMAIN=${DOMAIN}|" .env
  sed -i "s|EMAIL=.*|EMAIL=${EMAIL}|" .env
  # Permite acces fără OAuth pentru teste initiale
  sed -i "s|ALLOW_INSECURE_NOAUTH=.*|ALLOW_INSECURE_NOAUTH=1|" .env
  sed -i "s|HOST=.*|HOST=0.0.0.0|" .env

  success ".env generat cu parole random sigure."
  warn "Notează parolele de mai jos (salvează-le!):"
  echo ""
  echo -e "  ${YELLOW}JWT_SECRET${NC}         = $JWT_SECRET"
  echo -e "  ${YELLOW}MYSQL_PASSWORD${NC}     = $MYSQL_PASS"
  echo -e "  ${YELLOW}MYSQL_ROOT_PASSWORD${NC} = $MYSQL_ROOT_PASS"
  echo ""
else
  warn ".env deja există — NU îl suprascriu."
fi

# ── 6. Creează directorul de backup ─────────────────────────
mkdir -p "$APP_DIR/backups"
mkdir -p /var/log/caddy
chmod 755 /var/log/caddy

# ── 7. Pornire aplicație ─────────────────────────────────────
info "Construiesc și pornesc containerele (poate dura 2-5 min)..."
docker compose -f docker-compose.prod.yml pull --quiet || true
docker compose -f docker-compose.prod.yml up -d --build

# ── 8. Aștept health check ───────────────────────────────────
info "Aștept pornirea aplicației..."
RETRIES=30
until curl -sf http://localhost:3000/health >/dev/null 2>&1 || [ $RETRIES -eq 0 ]; do
  sleep 5
  RETRIES=$((RETRIES - 1))
  echo -n "."
done
echo ""

if curl -sf http://localhost:3000/health >/dev/null 2>&1; then
  success "Aplicația rulează! Health check OK."
else
  warn "Health check nu a răspuns încă — verifică: docker logs neoflame-app"
fi

# ── 9. Configurare SSH keys pentru GitHub Actions ────────────
echo ""
info "Configurez cheia SSH pentru GitHub Actions deploy automat..."

SSH_KEY_PATH="$HOME/.ssh/id_ed25519_neoflame"
if [ ! -f "$SSH_KEY_PATH" ]; then
  ssh-keygen -t ed25519 -C "github-actions-neoflame-deploy" -f "$SSH_KEY_PATH" -N ""
  cat "$SSH_KEY_PATH.pub" >> "$HOME/.ssh/authorized_keys"
  chmod 600 "$HOME/.ssh/authorized_keys"
  success "Cheie SSH generată."
else
  warn "Cheie SSH deja există."
fi

# ── 10. Afișare informații finale ────────────────────────────
VPS_IP=$(curl -sf https://api.ipify.org || echo "necunoscut")

echo ""
echo -e "${GREEN}╔══════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║         ✅  Setup complet!                           ║${NC}"
echo -e "${GREEN}╠══════════════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║${NC}  IP VPS:   ${YELLOW}${VPS_IP}${NC}"
echo -e "${GREEN}║${NC}  App URL:  ${YELLOW}http://${VPS_IP}:3000${NC} (până se propagă DNS)"
echo -e "${GREEN}║${NC}  Final:    ${YELLOW}https://${DOMAIN}${NC}"
echo -e "${GREEN}╠══════════════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║  Adaugă aceste secrete în GitHub → Settings →       ║${NC}"
echo -e "${GREEN}║  Secrets and variables → Actions:                   ║${NC}"
echo -e "${GREEN}╠══════════════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║${NC}  SSH_HOST        = ${YELLOW}${VPS_IP}${NC}"
echo -e "${GREEN}║${NC}  SSH_USER        = ${YELLOW}$(whoami)${NC}"
echo -e "${GREEN}║${NC}  SSH_PRIVATE_KEY = ${YELLOW}(vezi mai jos)${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "${YELLOW}── CHEIA PRIVATĂ SSH (copiaz-o în GitHub Secret SSH_PRIVATE_KEY) ──${NC}"
cat "$SSH_KEY_PATH"
echo ""
echo -e "${YELLOW}── DNS: Adaugă în Hostinger DNS Zone Editor ──${NC}"
echo -e "  A    @      ${VPS_IP}    TTL: auto"
echo -e "  A    www    ${VPS_IP}    TTL: auto"
echo ""
echo -e "${BLUE}Comenzi utile:${NC}"
echo "  docker compose -f docker-compose.prod.yml ps          # status"
echo "  docker compose -f docker-compose.prod.yml logs -f app # logs live"
echo "  docker compose -f docker-compose.prod.yml restart app # restart"
