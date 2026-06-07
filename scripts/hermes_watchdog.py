import time
import requests
import subprocess
import logging
import sys

# ==========================================
# Configurare Watchdog Hermes
# ==========================================

# URL-ul pe care vrei să îl monitorizezi. Câteva exemple:
# 1. Pentru Ollama (AI Agent): "http://localhost:11434/"
# 2. Pentru aplicația principală (NeoFlame): "http://localhost:3000/health"
# 3. For HermesAgent (if it has a local health endpoint): "http://localhost:8080/health"
CHECK_URL = "http://localhost:3000/health"  

# Setări de timp
TIMEOUT_MINUTES = 2
CHECK_INTERVAL_SECONDS = 10
FAILURES_THRESHOLD = (TIMEOUT_MINUTES * 60) // CHECK_INTERVAL_SECONDS

# Comanda de restart (dezcomentează varianta de care ai nevoie)
# Varianta 1: Docker (pentru agentul OT sau aplicația web)
RESTART_COMMAND = "docker restart neoagent" 
# Varianta 2: Docker Compose (pentru tot proiectul)
# RESTART_COMMAND = "docker compose -f docker-compose.local.yml restart app"
# Varianta 3: Systemd / Linux Service (pentru Ollama sau servicii native)
# RESTART_COMMAND = "sudo systemctl restart ollama"

# ==========================================

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

def check_hermes():
    try:
        # Make an HTTP GET request. If it responds in under 5 seconds with 200 OK, it is considered active.
        response = requests.get(CHECK_URL, timeout=5)
        return response.status_code == 200
    except requests.RequestException:
        return False

def main():
    failed_attempts = 0
    logging.info(f"Pornire Watchdog Hermes. Se verifică URL-ul: {CHECK_URL}")
    logging.info(f"If {FAILURES_THRESHOLD} consecutive checks fail (approx {TIMEOUT_MINUTES} minutes), it will restart.")
    
    while True:
        is_healthy = check_hermes()
        
        if is_healthy:
            if failed_attempts > 0:
                logging.info("Hermes și-a revenit! Contorul de erori a fost resetat.")
            failed_attempts = 0
        else:
            failed_attempts += 1
            logging.warning(f"Hermes nu a răspuns. Eșec {failed_attempts} din {FAILURES_THRESHOLD}.")
            
            if failed_attempts >= FAILURES_THRESHOLD:
                logging.error(f"Hermes nu a răspuns timp de {TIMEOUT_MINUTES} minute! Inițializare restart...")
                try:
                    logging.info(f"Execut comanda: {RESTART_COMMAND}")
                    subprocess.run(RESTART_COMMAND, shell=True, check=True)
                    logging.info("Comanda de restart a fost executată cu succes.")
                except subprocess.CalledProcessError as e:
                    logging.error(f"Eroare la executarea comenzii de restart: {e}")
                
                # Așteptăm 30 de secunde pentru ca serviciul să se restarteze complet
                logging.info("Aștept 30 de secunde pentru pornirea serviciului înainte să verific din nou...")
                time.sleep(30)
                failed_attempts = 0
                continue
                
        time.sleep(CHECK_INTERVAL_SECONDS)

if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        logging.info("Watchdog oprit de utilizator.")
        sys.exit(0)
