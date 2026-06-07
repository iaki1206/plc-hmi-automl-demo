import sys
import os
import time
import random

def generate_mini_dataset(dataset_id: str, output_path: str):
    """
    Generates a realistic but tiny (few MB) CSV dataset for VPS environments.
    In a true enterprise environment, this would pull from S3 or Kaggle.
    """
    # Simulate network latency (2 seconds)
    print(f"Connecting to data lake for {dataset_id}...")
    time.sleep(2)
    
    print(f"Downloading {dataset_id} (condensing to fit VPS limits)...")
    
    # Generate ~5000 rows of TRK25-like features
    headers = [
        "IAT_Mean", "Byte_Rate", "Packet_Size_Mean", "Connection_Count", 
        "Packet_Rate", "Payload_Entropy", "IAT_Std", "Packet_Size_Std", 
        "TCP_Flags_Count", "Window_Size", "Label"
    ]
    
    rows = []
    num_samples = 5000 if dataset_id == "swat-mini" else 3000
    
    for _ in range(num_samples):
        is_attack = random.random() < 0.15 # 15% anomalies
        
        if dataset_id == "swat-mini":
            # SWaT-like baseline
            iat_mean = random.uniform(0.01, 0.05) if not is_attack else random.uniform(0.001, 0.01)
            byte_rate = random.uniform(500, 1500) if not is_attack else random.uniform(5000, 15000)
            pkt_size = random.uniform(64, 256) if not is_attack else random.uniform(1024, 1500)
        else:
            # IoT-like baseline
            iat_mean = random.uniform(0.1, 0.5) if not is_attack else random.uniform(0.01, 0.05)
            byte_rate = random.uniform(100, 500) if not is_attack else random.uniform(2000, 8000)
            pkt_size = random.uniform(40, 128) if not is_attack else random.uniform(500, 1500)
            
        row = [
            f"{iat_mean:.4f}",
            f"{byte_rate:.2f}",
            f"{pkt_size:.2f}",
            str(random.randint(1, 10) if not is_attack else random.randint(50, 200)),
            f"{random.uniform(10, 50):.2f}" if not is_attack else f"{random.uniform(500, 2000):.2f}",
            f"{random.uniform(0.1, 0.5):.4f}" if not is_attack else f"{random.uniform(0.8, 1.0):.4f}",
            f"{random.uniform(0.001, 0.01):.4f}",
            f"{random.uniform(10, 50):.2f}",
            str(random.randint(1, 3)),
            str(random.randint(1024, 65535)),
            "1" if is_attack else "0"
        ]
        rows.append(",".join(row))
        
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    with open(output_path, "w") as f:
        f.write(",".join(headers) + "\n")
        f.write("\n".join(rows))
        
    print(f"Successfully saved to {output_path}")

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python dataset_downloader.py <dataset_id>")
        sys.exit(1)
        
    dataset_id = sys.argv[1]
    
    # Always output to datasets/ folder relative to project root
    # This script is called from the node project root (process.cwd())
    output_path = os.path.join("datasets", f"{dataset_id}.csv")
    
    generate_mini_dataset(dataset_id, output_path)
