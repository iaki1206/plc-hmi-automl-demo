# Dataset Research for ICS Security Platform

## KDD Cup 1999 Dataset

### Overview

- **Source**: UCI Machine Learning Repository
- **Purpose**: Network intrusion detection (Third International Knowledge Discovery and Data Mining Tools Competition)
- **Instances**: 4,000,000 records
- **Features**: 41 features + 1 label
- **License**: Creative Commons Attribution 4.0 International (CC BY 4.0)
- **DOI**: https://doi.org/10.24432/C51C7N

### Download Methods

1. **UCI ML Repo Python Package**:

```python
from ucimlrepo import fetch_ucirepo
kdd_cup_1999_data = fetch_ucirepo(id=130)
X = kdd_cup_1999_data.data.features
y = kdd_cup_1999_data.data.targets
```

2. **Kaggle**: https://www.kaggle.com/datasets/galaxyh/kdd-cup-1999-data
3. **Direct Download**: https://archive.ics.uci.edu/dataset/130/kdd+cup+1999+data

### 41 Features (from research papers)

**Basic TCP Connection Features (9)**:

1. duration - length of connection
2. protocol_type - tcp, udp, icmp
3. service - network service (http, ftp, etc.)
4. flag - connection status
5. src_bytes - bytes from source to destination
6. dst_bytes - bytes from destination to source
7. land - 1 if connection is from/to same host/port
8. wrong_fragment - number of wrong fragments
9. urgent - number of urgent packets

**Content Features (13)**: 10. hot - number of "hot" indicators 11. num_failed_logins - number of failed login attempts 12. logged_in - 1 if successfully logged in 13. num_compromised - number of "compromised" conditions 14. root_shell - 1 if root shell is obtained 15. su_attempted - 1 if "su root" command attempted 16. num_root - number of "root" accesses 17. num_file_creations - number of file creation operations 18. num_shells - number of shell prompts 19. num_access_files - number of operations on access control files 20. num_outbound_cmds - number of outbound commands 21. is_host_login - 1 if login belongs to host list 22. is_guest_login - 1 if login is a "guest" login

**Time-based Traffic Features (9)**: 23. count - number of connections to same host in past 2 seconds 24. srv_count - number of connections to same service in past 2 seconds 25. serror_rate - % of connections with "SYN" errors 26. srv_serror_rate - % of connections with "SYN" errors (same service) 27. rerror_rate - % of connections with "REJ" errors 28. srv_rerror_rate - % of connections with "REJ" errors (same service) 29. same_srv_rate - % of connections to same service 30. diff_srv_rate - % of connections to different services 31. srv_diff_host_rate - % of connections to different hosts

**Host-based Traffic Features (10)**: 32. dst_host_count - count of connections with same destination host 33. dst_host_srv_count - count of connections with same destination host and service 34. dst_host_same_srv_rate - % of same service connections 35. dst_host_diff_srv_rate - % of different service connections 36. dst_host_same_src_port_rate - % of same source port connections 37. dst_host_srv_diff_host_rate - % of different host connections 38. dst_host_serror_rate - % of connections with "SYN" errors 39. dst_host_srv_serror_rate - % of connections with "SYN" errors (same service) 40. dst_host_rerror_rate - % of connections with "REJ" errors 41. dst_host_srv_rerror_rate - % of connections with "REJ" errors (same service)

### Attack Types (5 categories, 23 total)

1. **DoS (Denial of Service)**: back, land, neptune, pod, smurf, teardrop
2. **R2L (Remote to Local)**: ftp_write, guessing_password, imap, multihop, phf, spy, warezclient, warezmaster
3. **U2R (User to Root)**: buffer_overflow, loadmodule, perl, rootkit
4. **Probe**: ipsweep, nmap, portsweep, satan
5. **Normal**: legitimate traffic

### Preprocessing Requirements (from established research)

1. **Data Cleaning**: Remove duplicate records (reduces dataset significantly)
2. **Feature Scaling**: Normalize numerical features to [0,1] range
3. **Encoding**: Convert categorical features (protocol_type, service, flag) to numerical
4. **Imbalance Handling**: Dataset heavily imbalanced (majority DoS attacks)
5. **Feature Selection**: Many papers use subset of 41 features (10-20 most important)

### Known Issues (from literature)

- High redundancy (78% duplicate records)
- Imbalanced class distribution
- Some features have low variance
- Not representative of modern network traffic (1999 data)

### References

[1] S. Stolfo, W. Fan, W. Lee, A. Prodromidis, and P. Chan, "KDD Cup 1999 Data," UCI Machine Learning Repository, 1999. [Dataset]. Available: https://doi.org/10.24432/C51C7N
[2] M. Tavallaee, E. Bagheri, W. Lu, and A. A. Ghorbani, "A detailed analysis of the KDD CUP 99 data set," in IEEE Symposium on Computational Intelligence for Security and Defense Applications, 2009.

## NSL-KDD Dataset

### Overview

- **Purpose**: Improved version of KDD Cup 99 addressing its limitations
- **Key Improvements**:
  - Removed duplicate records
  - Balanced class distribution
  - Separate training (125,973 records) and testing (22,544 records) sets
  - Difficulty level labels for each record

### Download

- Kaggle: https://www.kaggle.com/datasets/dhoogla/nslkdd
- Original: https://www.unb.ca/cic/datasets/nsl.html

### Features

- Same 41 features as KDD Cup 99
- Additional "difficulty_level" field (0-21)
- Better for research and benchmarking

## CICIDS2017/2018 Dataset

### Overview

- **Source**: Canadian Institute for Cybersecurity
- **Purpose**: Modern network intrusion detection with realistic traffic
- **Year**: 2017-2018 (more recent than KDD99)
- **Features**: 80+ features extracted using CICFlowMeter

### Advantages over KDD99

- Modern attack types (DDoS, Botnet, Web attacks, Infiltration)
- Realistic background traffic
- Labeled PCAP files
- Better representation of current threats

### Download

- Official: https://www.unb.ca/cic/datasets/ids-2017.html
- Kaggle: Various preprocessed versions available

## Implementation Plan for Application

### Phase 1: Dataset Integration

1. Download NSL-KDD (smaller, cleaner than KDD99)
2. Store in `/home/ubuntu/neoflame/datasets/`
3. Create preprocessing pipeline matching TRK25 features

### Phase 2: Feature Mapping

Map KDD99 features to TRK25 features:

- duration → inter_arrival_time
- src_bytes, dst_bytes → packet_size, byte_rate
- protocol_type → protocol
- count, srv_count → packet_rate
- serror_rate, rerror_rate → anomaly indicators

### Phase 3: Evaluation Metrics

Calculate:

- Accuracy = (TP + TN) / Total
- Precision = TP / (TP + FP)
- Recall = TP / (TP + FN)
- F1-Score = 2 _ (Precision _ Recall) / (Precision + Recall)
- Confusion Matrix
- ROC Curve and AUC

### Phase 4: Dashboard Integration

Create "Model Evaluation" page showing:

- Dataset statistics
- Training/testing split
- Real-time metric updates
- Confusion matrix heatmap
- ROC curve visualization
- Comparison with baseline models

## Detailed NSL-KDD Analysis

### Dataset Structure

- **Training Set**: KDDTrain+.txt (125,973 records)
- **Testing Set**: KDDTest+.txt (22,544 records)
- **Full Training**: KDDTrain+\_20Percent.txt (25,192 records) - for quick experiments
- **Features**: Same 41 features as KDD Cup 99
- **Additional Field**: difficulty_level (0-21) indicating detection difficulty

### Advantages for Research and Validation

1.  No duplicate records (unlike KDD99 with 78% duplicates)
2.  Balanced attack distribution
3.  Separate training/testing sets prevent overfitting evaluation
4.  Difficulty levels enable stratified analysis
5.  Widely used in security research (enables benchmarking)

### Preprocessing Steps (from literature)

1. **Categorical Encoding**:
   - protocol_type: {tcp, udp, icmp} → {0, 1, 2}
   - service: 70 unique values → one-hot encoding or label encoding
   - flag: 11 unique values → {SF, S0, REJ, ...} → numerical

2. **Normalization**:
   - Min-Max Scaling: x' = (x - min) / (max - min)
   - StandardScaler: x' = (x - mean) / std
   - Recommended: Min-Max for neural networks, StandardScaler for SVM

3. **Attack Category Mapping**:
   - Binary: {normal, attack}
   - 5-class: {normal, dos, probe, r2l, u2r}
   - 23-class: all individual attack types

### Feature Importance (from established research)

**Top 10 Most Important Features**:

1. src_bytes
2. dst_bytes
3. count
4. srv_count
5. serror_rate
6. srv_serror_rate
7. dst_host_count
8. dst_host_srv_count
9. dst_host_same_srv_rate
10. dst_host_diff_srv_rate

### Performance Benchmarks (from literature)

- Random Forest: ~99% accuracy (binary), ~97% (5-class)
- SVM: ~98% accuracy (binary), ~95% (5-class)
- Neural Network: ~99% accuracy (binary), ~98% (5-class)
- Naive Bayes: ~95% accuracy (binary), ~90% (5-class)

## Detailed CICIDS2017 Analysis

### Dataset Overview

- **Source**: Canadian Institute for Cybersecurity (CIC), University of New Brunswick
- **Collection Period**: 5 days (Monday to Friday)
- **Total Flows**: 2,830,743 records
- **Features**: 78-80 features (extracted using CICFlowMeter v3.0/v4.0)
- **Format**: CSV files (one per day)

### Daily Breakdown

- **Monday**: Benign traffic only (baseline)
- **Tuesday**: FTP-Patator, SSH-Patator attacks
- **Wednesday**: DoS/DDoS attacks (Slowloris, Slowhttptest, Hulk, GoldenEye)
- **Thursday**: Web attacks (Brute Force, XSS, SQL Injection), Infiltration
- **Friday**: Botnet, DDoS, PortScan

### CICFlowMeter Features (80+ features)

**Flow Identifiers**:

- Flow ID, Source IP, Source Port, Destination IP, Destination Port, Protocol, Timestamp

**Forward/Backward Flow Features**:

- Packet Length (min, max, mean, std)
- IAT (Inter-Arrival Time): min, max, mean, std
- PSH Flags, URG Flags, Header Length
- Packets/s, Bytes/s

**Flow-Level Features**:

- Flow Duration
- Total Fwd/Bwd Packets
- Total Length of Fwd/Bwd Packets
- Fwd/Bwd Packet Length Max/Min/Mean/Std
- Flow Bytes/s, Flow Packets/s

**TCP-Specific Features**:

- FIN Flag Count, SYN Flag Count, RST Flag Count
- PSH Flag Count, ACK Flag Count, URG Flag Count
- CWE Flag Count, ECE Flag Count
- Down/Up Ratio
- Average Packet Size
- Fwd/Bwd Segment Size Avg
- Fwd/Bwd Bytes/Bulk Avg/Rate
- Subflow Fwd/Bwd Packets/Bytes
- Init_Win_bytes_forward/backward
- act_data_pkt_fwd, min_seg_size_forward

**Statistical Features**:

- Active Mean/Std/Max/Min
- Idle Mean/Std/Max/Min

### Attack Types in CICIDS2017

1. **Brute Force**: FTP-Patator, SSH-Patator
2. **DoS**: Slowloris, Slowhttptest, Hulk, GoldenEye, Heartbleed
3. **DDoS**: LOIC-UDP, LOIC-HTTP
4. **Web Attacks**: SQL Injection, XSS (Cross-Site Scripting)
5. **Infiltration**: Dropbox download, Cool disk
6. **Botnet**: ARES
7. **PortScan**: Port scanning activity

### Advantages over KDD99/NSL-KDD

1. **Modern Attacks**: Includes contemporary threats (web attacks, botnets)
2. **Realistic Traffic**: Captured from real network with background traffic
3. **PCAP Files**: Original packet captures available for deep analysis
4. **More Features**: 80+ features vs 41 in KDD99
5. **Recent Data**: 2017 vs 1999 (18 years newer)

### Preprocessing Challenges

1. **Imbalanced Classes**: Benign traffic dominates (~80%)
2. **Infinite Values**: Some features contain Inf/-Inf (division by zero)
3. **NaN Values**: Missing values in some flows
4. **Large File Size**: ~6GB total (requires efficient loading)

### Recommended Preprocessing Pipeline

```python
# 1. Load dataset
df = pd.read_csv('CICIDS2017.csv')

# 2. Handle infinite values
df.replace([np.inf, -np.inf], np.nan, inplace=True)

# 3. Handle NaN values
df.fillna(0, inplace=True)  # or df.dropna()

# 4. Remove duplicate rows
df.drop_duplicates(inplace=True)

# 5. Encode labels
label_encoder = LabelEncoder()
df['Label'] = label_encoder.fit_transform(df['Label'])

# 6. Normalize features
scaler = StandardScaler()
X = scaler.fit_transform(df.drop(['Label'], axis=1))

# 7. Split train/test
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2)
```

## Implementation Strategy for System Validation

### Phase 1: Dataset Selection

**Primary Dataset**: NSL-KDD

- Reason: Smaller size, cleaner, widely used in security research
- Easier to integrate and faster training
- Better for initial model development

**Secondary Dataset**: CICIDS2017 (optional, for advanced validation)

- Reason: Modern attacks, more realistic
- Use for final validation and comparison
- Demonstrates generalization capability

### Phase 2: Feature Mapping to TRK25

| TRK25 Feature      | NSL-KDD Equivalent          | CICIDS2017 Equivalent          |
| ------------------ | --------------------------- | ------------------------------ |
| inter_arrival_time | Derived from duration/count | Fwd/Bwd IAT Mean               |
| packet_rate        | count, srv_count            | Flow Packets/s                 |
| byte_rate          | src_bytes/duration          | Flow Bytes/s                   |
| packet_size        | src_bytes/count             | Fwd/Bwd Packet Length Mean     |
| entropy            | Calculated from payload     | Not directly available         |
| tcp_flags          | flag feature                | FIN/SYN/RST/PSH/ACK Flag Count |
| window_size        | Not available               | Init_Win_bytes_forward         |
| protocol           | protocol_type               | Protocol                       |

### Phase 3: Evaluation Metrics Implementation

```python
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score
from sklearn.metrics import confusion_matrix, roc_curve, auc

# Calculate metrics
accuracy = accuracy_score(y_true, y_pred)
precision = precision_score(y_true, y_pred, average='weighted')
recall = recall_score(y_true, y_pred, average='weighted')
f1 = f1_score(y_true, y_pred, average='weighted')

# Confusion matrix
cm = confusion_matrix(y_true, y_pred)

# ROC curve
fpr, tpr, thresholds = roc_curve(y_true, y_pred_proba)
roc_auc = auc(fpr, tpr)
```

### Phase 4: Dashboard Integration

Create "Model Evaluation" page with:

1. **Dataset Statistics Card**:
   - Total records
   - Training/testing split
   - Class distribution (normal vs attacks)
   - Feature count

2. **Real-Time Metrics Card**:
   - Accuracy gauge (0-100%)
   - Precision, Recall, F1-Score bars
   - Auto-refresh every 5 seconds

3. **Confusion Matrix Heatmap**:
   - Interactive Chart.js heatmap
   - Color-coded (green=correct, red=incorrect)
   - Hover tooltips with counts

4. **ROC Curve Visualization**:
   - Line chart with AUC score
   - Diagonal reference line
   - Multiple curves for multi-class

5. **Feature Importance Chart**:
   - Bar chart of top 10 TRK25 features
   - Sorted by importance score
   - Links to SHAP analysis

### Research Contribution

This implementation will demonstrate:

1.  **Reproducibility**: Using standard datasets (NSL-KDD)
2.  **Validation**: Rigorous evaluation with multiple metrics
3.  **Comparison**: Benchmarking against published results
4.  **Generalization**: Testing on modern dataset (CICIDS2017)
5.  **Practical Application**: Real-time OT/ICS monitoring

### References

1. Tavallaee, M., Bagheri, E., Lu, W., & Ghorbani, A. A. (2009). A detailed analysis of the KDD CUP 99 data set. IEEE Symposium on Computational Intelligence for Security and Defense Applications.

2. Sharafaldin, I., Lashkari, A. H., & Ghorbani, A. A. (2018). Toward generating a new intrusion detection dataset and intrusion traffic characterization. ICISSp, 108-116.

3. Paulauskas, N., & Auskalnis, J. (2017). Analysis of data pre-processing influence on intrusion detection using NSL-KDD dataset. IEEE Open Conference of Electrical, Electronic and Information Sciences.

4. Stiawan, D., Idris, M. Y. B., Bamhdi, A. M., & Budiarto, R. (2020). CICIDS-2017 dataset feature analysis with information gain for anomaly detection. IEEE Access, 8, 132911-132921.

5. Lashkari, A. H., Draper-Gil, G., Mamun, M. S. I., & Ghorbani, A. A. (2017). Characterization of Tor traffic using time based features. ICISSp, 253-262.
