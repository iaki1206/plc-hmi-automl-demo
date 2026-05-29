import sys
import json
import os

# Ensure the eTaPR package cloned dir is in path
script_dir = os.path.dirname(os.path.abspath(__file__))
etapr_path = os.path.join(script_dir, 'eTaPR')
if etapr_path not in sys.path:
    sys.path.append(etapr_path)

try:
    from eTaPR_pkg import etapr  # type: ignore
except ImportError as e:
    print(json.dumps({"error": f"Failed to import eTaPR_pkg: {e}"}))
    sys.exit(1)

def main():
    try:
        # Read JSON from stdin
        input_data = sys.stdin.read()
        data = json.loads(input_data)
        
        anomalies = data.get("anomalies", [])
        predictions = data.get("predictions", [])
        
        if not anomalies or not predictions:
            raise ValueError("anomalies and predictions must not be empty")
        if len(anomalies) != len(predictions):
            raise ValueError("anomalies and predictions must have the same length")
            
        # evaluate_w_streams expects lists of 1 and -1
        theta_p = float(data.get("theta_p", 0.5))
        theta_r = float(data.get("theta_r", 0.1))
        
        # eTaPR streams function:
        # It takes two lists of 1s (normal) and -1s (anomaly)
        result = etapr.evaluate_w_streams(anomalies, predictions, theta_p=theta_p, theta_r=theta_r)
        
        # Extract the metrics we care about, it returns a dict with eTaP, eTaR, f1, etc.
        # It also returns point_adjust_precision etc.
        output = {
            "eTaP": result.get("eTaP", 0.0),
            "eTaR": result.get("eTaR", 0.0),
            "eTaF1": result.get("f1", 0.0),
            "point_adjust_precision": result.get("point_adjust_precision", 0.0),
            "point_adjust_recall": result.get("point_adjust_recall", 0.0)
        }
        
        print(json.dumps(output))
        
    except Exception as e:
        print(json.dumps({"error": str(e)}))
        sys.exit(1)

if __name__ == "__main__":
    main()
