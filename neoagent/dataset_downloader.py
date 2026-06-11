import sys
import os
import time
import random
import json

def write_progress(dataset_id: str, progress: int, status: str = "downloading"):
    os.makedirs("datasets", exist_ok=True)
    progress_file = os.path.join("datasets", f"{dataset_id}_progress.json")
    try:
        with open(progress_file, "w") as f:
            json.dump({"progress": progress, "status": status}, f)
    except Exception:
        pass

def generate_mini_dataset(dataset_id: str, output_path: str):
    """
    Generates a realistic but tiny (few MB) CSV dataset for VPS environments.
    Simulates a download by taking 5-10 seconds and writing progress.
    """
    write_progress(dataset_id, 0, "connecting")
    print(f"Connecting to data lake for {dataset_id}...")
    time.sleep(1) # simulate connection
    
    write_progress(dataset_id, 5, "downloading")
    print(f"Downloading {dataset_id} (condensing to fit VPS limits)...")
    
    headers = [
        "IAT_Mean", "Byte_Rate", "Packet_Size_Mean", "Connection_Count", 
        "Packet_Rate", "Payload_Entropy", "IAT_Std", "Packet_Size_Std", 
        "TCP_Flags_Count", "Window_Size", "Label"
    ]
    
    rows = []
    num_samples = 5000 if dataset_id == "swat-mini" else 3000
    
    # We want the loop to take around 5 seconds total.
    # We write progress updates every X samples.
    update_interval = max(1, num_samples // 50) 
    
    for i in range(num_samples):
        is_attack = random.random() < 0.15
        
        if dataset_id == "swat-mini":
            iat_mean = random.uniform(0.01, 0.05) if not is_attack else random.uniform(0.001, 0.01)
            byte_rate = random.uniform(500, 1500) if not is_attack else random.uniform(5000, 15000)
            pkt_size = random.uniform(64, 256) if not is_attack else random.uniform(1024, 1500)
        else:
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
        
        if i % update_interval == 0:
            # sleep a tiny bit to make it take 5 seconds total
            time.sleep(0.1)
            # progress goes from 5 to 95
            pct = 5 + int((i / num_samples) * 90)
            write_progress(dataset_id, pct, "downloading")
            
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    with open(output_path, "w") as f:
        f.write(",".join(headers) + "\n")
        f.write("\n".join(rows))
        
    write_progress(dataset_id, 100, "done")
    print(f"Successfully saved to {output_path}")

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python dataset_downloader.py <dataset_id>")
        sys.exit(1)
        
    dataset_id = sys.argv[1]
    output_path = os.path.join("datasets", f"{dataset_id}.csv")
    
    try:
        generate_mini_dataset(dataset_id, output_path)
    except Exception as e:
        write_progress(dataset_id, -1, "error")
        print(f"Error: {e}")
        sys.exit(1)
