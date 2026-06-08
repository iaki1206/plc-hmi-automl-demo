# Ghid de Configurare VPS Hostinger & CI/CD (NeoFlame)

Acest document conține toți pașii pe care trebuie să îi parcurgi manual pentru a lega serverul Hostinger la GitHub, Tailscale și la domeniul `neoflame.tech`.

## 1. Configurarea Domeniului (Hostinger DNS)

Loghează-te în panoul de control Hostinger.

1. Găsește domeniul **neoflame.tech** și mergi la editorul zonei DNS (DNS Zone Editor).
2. Adaugă o înregistrare de tip **A**:
   - **Name/Host:** `@` (sau lasă liber, depinde de interfață)
   - **Points to:** [Adresa IP publică a VPS-ului tău]
   - **TTL:** Default
3. Adaugă încă o înregistrare de tip **A** pentru subdomeniul `www` (opțional, dar recomandat):
   - **Name/Host:** `www`
   - **Points to:** [Adresa IP publică a VPS-ului tău]

## 2. Configurarea VPS-ului (Hostinger)

Conectează-te prin SSH (ex. folosind PuTTY, Termius sau PowerShell) pe VPS-ul tău.

### A. Instalare Docker & Git

Rulează aceste comenzi pe rând pentru a instala Docker:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER
```

_Notă: Poate fi necesar să ieși și să reintri (exit) pe server pentru ca grupul docker să se aplice._

### B. Instalare și Conectare Tailscale

```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up
```

După ce rulezi comanda `tailscale up`, îți va oferi un link. Deschide-l în browser și autentifică-te. Serverul va apărea acum în rețeaua ta privată Tailscale.
Rulează `tailscale ip -4` și notează-ți adresa IP afișată (ex: `100.x.y.z`). Acesta este IP-ul tău privat.

### C. Descărcarea inițială a proiectului

```bash
cd ~
git clone https://github.com/iaki1206/plc-hmi-automl-demo.git
cd plc-hmi-automl-demo
```

_Atenție: Înlocuiește URL-ul de mai sus cu linkul tău real către repository-ul de GitHub!_

### D. Pornirea aplicației pentru prima dată

```bash
docker-compose -f docker-compose.prod.yml up -d
```

### E. Descărcarea Modelului LLM (Ollama)

Ollama rulează acum izolat și sigur în interiorul containerelor Docker pe VPS. Pentru ca funcționalitățile de IA (chat-ul cu Neo și clasificarea automată a incidentelor) să fie active pe `neoflame.tech`, descarcă modelul ultra-ușor optimizat pentru resurse limitate executând următoarea comandă în terminalul tău SSH:

```bash
docker exec -it neoflame-ollama ollama pull qwen2.5-coder:1.5b
```

_(Modelul `qwen2.5-coder:1.5b` este ultra-optimizat pentru a rula rapid chiar și pe un VPS fără placă video, oferind performanță excelentă pentru agentul AI)._

## 3. Setarea GitHub Actions (Auto-Upgrade)

Acum vom configura GitHub-ul să se conecteze la Tailscale și să lanseze comanda de update automat.

### A. Generarea Cheii Tailscale

1. Intră în [Tailscale Admin Console](https://login.tailscale.com/admin/settings/keys).
2. Mergi la **Settings -> Keys -> Auth keys**.
3. Apasă pe **Generate auth key**.
4. Bifează **Reusable** și **Ephemeral**.
5. Apasă **Generate** și copiază cheia lungă (începe cu `tskey-auth-...`).

### B. Adăugarea Secretelor în GitHub

1. Intră pe GitHub în repository-ul plc-hmi-automl-demo.
2. Mergi la **Settings -> Secrets and variables -> Actions**.
3. Adaugă pe rând următoarele `Repository secrets` apăsând butonul "New repository secret":

| Numele Secretului   | Valoarea pe care o introduci                                                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `TAILSCALE_AUTHKEY` | Cheia copiată mai devreme (`tskey-auth-...`)                                                                                                     |
| `SSH_HOST`          | IP-ul privat Tailscale al VPS-ului (`100.x.y.z`)                                                                                                 |
| `SSH_USER`          | Numele utilizatorului de pe VPS (de obicei `root` sau ubuntu)                                                                                    |
| `SSH_PRIVATE_KEY`   | Conținutul cheii tale private SSH care are acces la VPS. (Poți folosi și comandă pe VPS: `cat ~/.ssh/id_rsa` sau `id_ed25519` pentru a o obține) |

_Dacă VPS-ul a fost generat doar cu parolă, va trebui să generezi o pereche de chei SSH (`ssh-keygen`), să pui public key-ul în `~/.ssh/authorized_keys` pe VPS, și private key-ul în GitHub la `SSH_PRIVATE_KEY`._

## 4. Gata! Testarea Sistemului

Fă o modificare mică în cod (din VS Code, pe PC-ul tău local) și dă un push pe ramura `main`.
Dacă ai setat secretele corect, vei vedea o nouă acțiune în tab-ul "Actions" pe GitHub. Când se termină, modificările tale vor fi live pe `https://neoflame.tech` în câteva secunde!

## 5. Restaurarea Bazei de Date (Restore)

Dacă vreodată aplicația eșuează sau datele sunt compromise, poți restaura foarte simplu:

1. Conectează-te pe server prin SSH (via Tailscale).
2. Navighează în folderul proiectului: `cd ~/plc-hmi-automl-demo`
3. Rulează scriptul de restore: `./scripts/restore_db.sh`
   _(Scriptul va găsi automat cel mai recent backup generat în folderul `backups/` și va rescrie baza de date)._
