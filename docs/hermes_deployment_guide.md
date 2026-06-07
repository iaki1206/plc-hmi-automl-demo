# 🔥 Sistem de Redundanță HermesFlame.tech

## GitHub + Hostinger VPS + CI/CD

## 📋 Arhitectura

```
┌─────────────────┐
│   YOU (Local)   │
└────────┬────────┘
         │ git push
         ▼
┌─────────────────────────┐
│     GITHUB REPO         │
│  ┌─────┐  ┌─────────┐  │
│  │main │  │ develop │  │
│  └─────┘  └─────────┘  │
│  ┌─────────────────┐   │
│  │ GitHub Actions  │   │
│  │  CI/CD Pipeline │   │
│  └─────────────────┘   │
└────────┬────────────────┘
         │
    ┌────┴────┐
    ▼         ▼
┌────────┐ ┌──────────┐
│VPS PROD│ │VPS STAGING│
│neoflame│ │staging    │
│.tech   │ │.neoflame  │
│        │ │.tech      │
│Node.js │ │Node.js    │
│PM2     │ │PM2        │
│Nginx   │ │Nginx      │
│SSL     │ │SSL        │
│Ollama  │ │Ollama     │
│Hermes  │ │Hermes     │
└────────┘ └──────────┘
```

---

## 1️⃣ GITHUB REPOSITORY

### Structură:

```
neoflame/
├── .github/workflows/
│   ├── deploy-production.yml
│   ├── deploy-staging.yml
│   └── backup.yml
├── .scripts/
│   ├── deploy.sh
│   └── deploy-staging.sh
├── hermes/
├── services/
├── data/
├── src/          # Vibe Coding UI
├── package.json
└── README.md
```

### GitHub Secrets Required

| Secret                    | Description                                            |
| ------------------------- | ------------------------------------------------------ |
| `SSH_PRIVATE_KEY`         | SSH key for production VPS                             |
| `SSH_PRIVATE_KEY_STAGING` | SSH key for staging VPS                                |
| `SSH_USER`                | VPS username (e.g., `deploy`)                          |
| `SSH_HOST`                | Production VPS IP (Tailscale private IP)               |
| `SSH_HOST_STAGING`        | Staging VPS IP (Tailscale private IP)                  |
| `TAILSCALE_AUTHKEY`       | Tailscale Auth Key for secure GitHub runner connection |

---

## 2️⃣ HOSTINGER VPS — SETUP COMPLET

### A. Initial Server Setup

```bash
# Connect
ssh root@YOUR_VPS_IP

# Update
apt update && apt upgrade -y

# Create deploy user
adduser deploy
usermod -aG sudo deploy

# SSH key auth (from your laptop)
# Copy ~/.ssh/id_ed25519.pub to /home/deploy/.ssh/authorized_keys

# Disable root login
sed -i 's/PermitRootLogin yes/PermitRootLogin no/' /etc/ssh/sshd_config
systemctl restart sshd

# Firewall
ufw allow OpenSSH
ufw allow http
ufw allow https
ufw enable
```

### B. Node.js + PM2

```bash
ssh deploy@YOUR_VPS_IP

# NVM
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.2/install.sh | bash
source ~/.bashrc

# Node.js LTS
nvm install --lts
node -v  # v22.x

# PM2
npm install -g pm2
pm2 startup systemd
```

### C. Nginx + SSL

```bash
sudo apt install nginx -y

# Nginx config
sudo tee /etc/nginx/sites-available/neoflame << 'EOF'
server {
    listen 80;
    server_name neoflame.tech www.neoflame.tech;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
EOF

sudo ln -s /etc/nginx/sites-available/neoflame /etc/nginx/sites-enabled/
sudo rm /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx

# SSL
sudo apt install certbot python3-certbot-nginx -y
sudo certbot --nginx -d neoflame.tech -d www.neoflame.tech
```

### D. Ollama + hermes3:8b

The **Hermes Agent** evaluates deep conversational histories and generates highly structured data outputs. Running this locally requires Ollama. 

For the Hermes Agent to not drop context on long PCAP logs, you MUST increase the `num_ctx` window to at least 64k.

1. **Create the Modelfile:**
```text
FROM hermes3:8b
PARAMETER num_ctx 64000
PARAMETER temperature 0.3
SYSTEM You are Hermes AI Agent for HermesFlame. Analyze ICS traffic and detect anomalies.
```

2. **Create the local model container:**
```bash
ollama create hermes3-8b-64k -f ~/Modelfile

# Install Ollama
curl -fsSL https://ollama.com/install.sh | sh

# Verify
curl http://localhost:11434/v1/models
sudo systemctl enable ollama
```

### E. Hermes Agent

```bash
# Install Hermes
curl -fsSL https://raw.githubusercontent.com/NousResearch/hermes-agent/main/scripts/install.sh | bash
source ~/.bashrc

# Configure with Ollama
hermes model
# Select: "Custom endpoint"
# URL: http://localhost:11434/v1
# API key: (empty)
# Model: qwen2.5-7b-64k

hermes doctor
```

### F. HermesFlame App Setup

```bash
sudo mkdir -p /var/www/neoflame
sudo chown deploy:deploy /var/www/neoflame

cd /var/www/neoflame
git clone https://github.com/YOUR_USERNAME/neoflame.git .

npm ci --production

# .env
cat << 'EOF' > .env
NODE_ENV=production
PORT=3000
HERMES_STATE_PATH=/var/www/neoflame/hermes
HERMES_ENDPOINT=http://localhost:11434/v1
HERMES_MODEL=hermes3-8b-64k
OLLAMA_HOST=http://localhost:11434
EOF

mkdir -p logs backups
pm2 start ecosystem.config.js
pm2 save
```

---

## 3️⃣ REDUNDANȚĂ & BACKUP

### VPS Backup (Cron)

```bash
crontab -e

# Daily backup at 2 AM
0 2 * * * cd /var/www/neoflame && tar -czf backups/auto-$(date +\%Y\%m\%d).tar.gz . --exclude='node_modules' --exclude='backups' --exclude='logs' && find backups/ -name 'auto-*.tar.gz' -mtime +7 -delete

# Weekly full backup
0 3 * * 0 cd /var/www/neoflame && tar -czf backups/full-$(date +\%Y\%m\%d).tar.gz .
```

### Staging as Failover

```nginx
# /etc/nginx/sites-available/neoflame (with backup)
upstream neoflame {
    server 127.0.0.1:3000 weight=5;     # Production
    server STAGING_IP:3000 backup;      # Failover
}

server {
    location / {
        proxy_pass http://neoflame;
    }
}
```

---

## 4️⃣ MONITORING

```bash
# PM2 dashboard
pm2 monit

# Logs
pm2 logs neoflame --lines 100

# Health check script
#!/bin/bash
HEALTH=$(curl -s http://localhost:3000/health)
if [ $? -ne 0 ]; then
  echo "HermesFlame DOWN!"
  pm2 restart neoflame
  # Send alert
fi
```
