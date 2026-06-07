# AutoML Research for TRK25 & VoltRuptor Modules

## Key Findings from Established Research

### ICS-Defender AutoML Framework (2024)

- Combines advanced feature engineering with AutoML
- Includes preprocessing, feature selection, feature transformation
- Automatic model utilization, training and aggregation
- Achieves 93-94% accuracy on power systems attack datasets
- Uses ensemble of multiple trained models

### Network Traffic Features for ICS Anomaly Detection

Based on research from VTT Technical Research Centre of Finland:

**25 Key Features for TRK25 Module:**

1. Source IP address
2. Destination IP address
3. Source port
4. Destination port
5. Protocol type (TCP/UDP/ICMP/ARP)
6. Packet length
7. Time to live (TTL)
8. TCP flags (SYN, ACK, FIN, RST, PSH, URG)
9. Window size
10. Sequence number delta
11. Acknowledgment number delta
12. Inter-arrival time
13. Packet rate (packets/second)
14. Byte rate (bytes/second)
15. Connection duration
16. Payload entropy
17. Function code (Modbus/DNP3)
18. Register address range
19. Register value range
20. Request/Response ratio
21. Unique destinations count
22. Unique sources count
23. Multicast traffic ratio
24. Broadcast traffic ratio
25. Protocol anomaly score

### VoltRuptor Module - Power/Control Attack Detection

Based on research on SCADA/PLC attacks:

**Attack Categories:**

1. Unauthorized Access - Illegal register read/write
2. DoS Attack - Traffic flooding, resource exhaustion
3. MITM Attack - Command injection, response manipulation
4. Malicious Code - Firmware tampering, logic bombs
5. Configuration Error - Misconfigured parameters
6. Voltage Manipulation - Illegal setpoint changes
7. Power Disruption - Emergency stop abuse

**Detection Features:**

- Command frequency analysis
- Setpoint change velocity
- Register access patterns
- Response time anomalies
- Power consumption correlation
- Control loop deviation

### ML Algorithms for ICS Anomaly Detection

Recommended algorithms based on research:

1. Random Forest - Best for multi-class classification
2. One-Class SVM - Unsupervised anomaly detection
3. Isolation Forest - Outlier detection
4. LSTM Networks - Temporal pattern recognition
5. Autoencoders - Reconstruction-based anomaly detection

### Feature Engineering Pipeline

1. Data Preprocessing
   - Missing value handling
   - Normalization/Standardization
   - Categorical encoding

2. Feature Selection
   - Correlation analysis
   - Mutual information
   - Recursive feature elimination

3. Feature Transformation
   - PCA for dimensionality reduction
   - Polynomial features
   - Time-based aggregations

### Evaluation Metrics

- Accuracy
- Precision
- Recall
- F1-Score
- ROC-AUC
- False Positive Rate (critical for ICS)
