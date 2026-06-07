import os
import csv
import random
from pathlib import Path

# Configurari
INPUT_DIR = Path(r"C:\Users\iaki\Desktop\Resurse")
OUTPUT_DIR = Path(r"C:\Users\iaki\Desktop\Resurse_10GB_Cloud")
MAX_NORMAL_RATIO = 0.20 # Pastram doar 20% din traficul normal la dataset-urile masive

def create_condensed_library():
    print(f"[*] Incepem crearea librariei condensate in: {OUTPUT_DIR}")
    OUTPUT_DIR.mkdir(exist_ok=True)
    
    for item in INPUT_DIR.iterdir():
        if not item.is_dir(): continue
        
        out_item_dir = OUTPUT_DIR / item.name
        out_item_dir.mkdir(exist_ok=True)
        print(f"\n[+] Procesez: {item.name}")
        
        for root, _, files in os.walk(item):
            for file in files:
                if file.endswith('.crdownload'):
                    print(f"  [!] Ignor fisier incomplet: {file}")
                    continue
                    
                in_path = Path(root) / file
                out_path = out_item_dir / file
                size_mb = in_path.stat().st_size / (1024*1024)
                
                # Ignoram arhivele uriase .zip descarcate, trebuie dezarhivate intai!
                if file.endswith('.zip') and size_mb > 1000:
                    print(f"  [!] Ignor arhiva uriasa: {file}. Te rog sa o dezarhivezi intai!")
                    continue
                
                # Fisiere mici (< 500MB) le copiem integral pentru ca nu strica limita de 10GB
                size_mb = in_path.stat().st_size / (1024*1024)
                if size_mb < 500 or not file.endswith('.csv'):
                    print(f"  [-] Copiez integral: {file} ({size_mb:.1f} MB)")
                    with open(in_path, 'rb') as src, open(out_path, 'wb') as dst:
                        dst.write(src.read())
                    continue
                
                # Fisiere gigantice (SWaT, IoT, WADI) le condensam
                print(f"  [-] Condensez: {file} ({size_mb:.1f} MB)... Asteapta.")
                
                try:
                    with open(in_path, 'r', encoding='utf-8', errors='ignore') as f_in, \
                         open(out_path, 'w', encoding='utf-8', newline='') as f_out:
                        
                        reader = csv.reader(f_in)
                        writer = csv.writer(f_out)
                        
                        # Pastram headerele (pot fi 1 sau 2 randuri la SWaT)
                        for _ in range(2):
                            try:
                                row = next(reader)
                                writer.writerow(row)
                            except StopIteration:
                                break
                                
                        # Logica inteligenta: daca contine 'attack' sau '1' in ultimele coloane, salvam
                        # Altfel (Normal), salvam cu o probabilitate de MAX_NORMAL_RATIO
                        kept = 0
                        skipped = 0
                        for row in reader:
                            row_str = str(row).lower()
                            is_attack = 'attack' in row_str or 'anomaly' in row_str or "1" in row[-1:]
                            
                            if is_attack or random.random() < MAX_NORMAL_RATIO:
                                writer.writerow(row)
                                kept += 1
                            else:
                                skipped += 1
                                
                    print(f"      -> Finalizat! Pastrate: {kept} randuri. Omise: {skipped} randuri de trafic plictisitor.")
                except Exception as e:
                    print(f"      -> Eroare la procesare: {e}")

    print("\n[v] GATA! Libraria condensata de 10GB pentru Cloud a fost creata cu succes!")

if __name__ == "__main__":
    create_condensed_library()
