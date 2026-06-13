import os
import random
import csv

# 1. Calea către folderul sau fișierul de 10GB
INPUT_PATH = r"C:\Users\iaki\Documents\GitHub\SOLO\Training_Library_10GB"

# 2. Unde vrem să salvăm varianta "Mini" (am pus-o direct in proiectul NeoFlame)
OUTPUT_FILE = r"C:\Users\iaki\Documents\GitHub\NeoFlame 1.0\datasets\Dataset_Mini_Export.csv"

# 3. Cât la sută din date vrem să păstrăm? (ex: 0.01 înseamnă 1%, 0.05 înseamnă 5%)
# Dintr-un fișier de 10GB, 1% va rezulta în ~100MB.
SAMPLE_FRACTION = 0.01 

def process_path(input_path):
    print(f"== INCEPEM PROCESAREA ==\nCale: {input_path}")
    os.makedirs(os.path.dirname(OUTPUT_FILE), exist_ok=True)
    
    is_first_file = True
    total_kept = 0
    total_read = 0
    
    with open(OUTPUT_FILE, 'w', encoding='utf-8', newline='') as f_out:
        writer = csv.writer(f_out)
        
        # Funcție internă ca să nu repetăm codul
        def process_single_csv(filepath):
            nonlocal is_first_file, total_kept, total_read
            print(f"Citesc: {os.path.basename(filepath)}...")
            
            with open(filepath, 'r', encoding='utf-8') as f_in:
                reader = csv.reader(f_in)
                try:
                    header = next(reader)
                    # Scriem headerul o singură dată (dacă unim mai multe fisiere)
                    if is_first_file:
                        writer.writerow(header)
                        is_first_file = False
                except StopIteration:
                    return # Fisier gol
                
                kept_here = 0
                read_here = 0
                for row in reader:
                    read_here += 1
                    total_read += 1
                    
                    # Logica magică: Păstrăm linia cu o șansă de 1% (sau cât ai pus la SAMPLE_FRACTION)
                    # Citim linie cu linie ca să nu blocăm memoria RAM!
                    if random.random() < SAMPLE_FRACTION:
                        writer.writerow(row)
                        kept_here += 1
                        total_kept += 1
                        
                print(f"  -> Extrase: {kept_here} linii (din {read_here}).")

        # Verificăm dacă i-ai dat un fisier sau un folder
        if os.path.isfile(input_path):
            if input_path.endswith('.csv'):
                process_single_csv(input_path)
        elif os.path.isdir(input_path):
            for root, dirs, files in os.walk(input_path):
                for file in files:
                    if file.endswith('.csv'):
                        full_path = os.path.join(root, file)
                        process_single_csv(full_path)
                        
    print("\n== FINALIZAT ==")
    print(f"Total procesat: {total_read} linii.")
    print(f"Total salvat in MINI Dataset: {total_kept} linii.")
    print(f"Fișierul final se află aici: {OUTPUT_FILE}")

if __name__ == "__main__":
    process_path(INPUT_PATH)
