import os
import csv
import json
from pathlib import Path
from typing import Dict, List, Any

# Baza folderului cu resurse (Desktop-ul tau)
BASE_DIR = Path(r"C:\Users\iaki\Desktop\Resurse")

def get_file_size_mb(filepath: Path) -> float:
    return filepath.stat().st_size / (1024 * 1024)

def analyze_csv_structure(filepath: Path) -> Dict[str, Any]:
    """Citeste primele randuri din CSV pentru a detecta coloanele si structura"""
    try:
        with open(filepath, 'r', encoding='utf-8', errors='ignore') as f:
            reader = csv.reader(f)
            headers = next(reader, None)
            
            # Unele dataset-uri (SWaT) au doua randuri de headere
            if headers and len(headers) > 0 and headers[0].strip() == '':
                headers = next(reader, None)
                
            first_row = next(reader, None)
            
            return {
                "columns_count": len(headers) if headers else 0,
                "columns": headers[:10] if headers else [], # Primele 10 coloane
                "has_attack_label": any(col and ('attack' in col.lower() or 'label' in col.lower() or 'class' in col.lower()) for col in (headers or [])),
                "first_data_sample": first_row[:5] if first_row else []
            }
    except Exception as e:
        return {"error": str(e)}

def scan_datasets():
    print(f"[*] Incep scanarea folderului: {BASE_DIR}")
    if not BASE_DIR.exists():
        print("[!] Eroare: Folderul nu exista!")
        return

    report = {}

    for item in BASE_DIR.iterdir():
        if item.is_dir():
            print(f"\n[+] Analizez Dataset-ul: {item.name}")
            dataset_info = {"total_size_mb": 0, "files": []}
            
            for root, _, files in os.walk(item):
                for file in files:
                    if file.endswith('.crdownload'):
                        print(f"  [SKIP] Fisier in curs de descarcare ignorat: {file}")
                        continue
                        
                    filepath = Path(root) / file
                    size_mb = get_file_size_mb(filepath)
                    dataset_info["total_size_mb"] += size_mb
                    
                    file_info = {
                        "name": file,
                        "size_mb": round(size_mb, 2),
                        "type": filepath.suffix
                    }
                    
                    if file.endswith('.csv'):
                        # Nu scanam fisiere mai mari de 5GB complet ca sa nu blocam RAM-ul
                        print(f"  [-] Extrag structura din: {file} ({size_mb:.2f} MB)")
                        structure = analyze_csv_structure(filepath)
                        file_info["structure"] = structure
                        
                    dataset_info["files"].append(file_info)
            
            print(f"  => Total Dataset Size: {dataset_info['total_size_mb']:.2f} MB")
            report[item.name] = dataset_info

    # Salvam raportul pentru ca aplicatia/Hermes sa stie cu ce are de-a face
    report_path = Path("dataset_analysis_report.json")
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)
        
    print(f"\n[v] Raport salvat cu succes in: {report_path.absolute()}")
    print("[*] Acum Hermes poate citi acest raport pentru a decide cum condensam datele la 10GB.")

if __name__ == "__main__":
    scan_datasets()
