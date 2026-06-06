import xml.etree.ElementTree as ET
import os

def create_drawio():
    mxfile = ET.Element('mxfile', {
        'host': 'Electron',
        'modified': '2026-05-22T19:45:00.000Z',
        'agent': '5.0',
        'version': '20.0.0',
        'type': 'device'
    })
    
    diagram = ET.SubElement(mxfile, 'diagram', {
        'id': 'neoflame-arch',
        'name': 'HermesFlame LTR-MF Architecture'
    })
    
    model = ET.SubElement(diagram, 'mxGraphModel', {
        'dx': '1422',
        'dy': '798',
        'grid': '1',
        'gridSize': '10',
        'guides': '1',
        'tooltips': '1',
        'connect': '1',
        'arrows': '1',
        'fold': '1',
        'page': '1',
        'pageScale': '1',
        'pageWidth': '827',
        'pageHeight': '1169',
        'math': '0',
        'shadow': '0'
    })
    
    root = ET.SubElement(model, 'root')
    
    # Layer 0 & 1
    ET.SubElement(root, 'mxCell', {'id': '0'})
    ET.SubElement(root, 'mxCell', {'id': '1', 'parent': '0'})
    
    # Styling templates
    plc_style = "swimlane;whiteSpace=wrap;html=1;fillColor=#0f172a;strokeColor=#38bdf8;fontColor=#f8fafc;fontStyle=1;startSize=30;rounded=1;arcSize=8;strokeWidth=2;"
    layer_style = "swimlane;whiteSpace=wrap;html=1;fillColor=#1e293b;strokeColor=#0ea5e9;fontColor=#f8fafc;fontStyle=1;startSize=24;rounded=1;arcSize=8;"
    comp_style = "rounded=1;whiteSpace=wrap;html=1;fillColor=#334155;strokeColor=#94a3b8;fontColor=#cbd5e1;fontSize=11;"
    db_style = "shape=cylinder;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=15;fillColor=#1e1b4b;strokeColor=#818cf8;fontColor=#e0e7ff;fontSize=11;"
    quar_style = "rounded=1;whiteSpace=wrap;html=1;fillColor=#292524;strokeColor=#d97706;fontColor=#fef3c7;fontSize=11;strokeWidth=2;"
    hmi_style = "swimlane;whiteSpace=wrap;html=1;fillColor=#0f172a;strokeColor=#a855f7;fontColor=#f8fafc;fontStyle=1;startSize=30;rounded=1;arcSize=8;strokeWidth=2;"
    hmi_comp_style = "rounded=1;whiteSpace=wrap;html=1;fillColor=#1e1b4b;strokeColor=#c084fc;fontColor=#e9d5ff;fontSize=11;"
    
    edge_style = "edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;strokeColor=#38bdf8;strokeWidth=1.5;fontColor=#cbd5e1;fontSize=10;"
    alert_edge_style = "edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;strokeColor=#ef4444;strokeWidth=2;fontColor=#fca5a5;fontSize=10;"
    hmi_edge_style = "edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;strokeColor=#a855f7;strokeWidth=2;dashed=1;fontColor=#e9d5ff;fontSize=10;"

    # 1. PLC Runtime Container
    ET.SubElement(root, 'mxCell', {
        'id': 'plc_container',
        'value': 'Siemens S7-1500 PLC Runtime Environment',
        'style': plc_style,
        'vertex': '1',
        'parent': '1'
    }).append(ET.Element('mxGeometry', {'x': '40', 'y': '40', 'width': '380', 'height': '620', 'as': 'geometry'}))

    # 1.1 Innate Layer Container
    ET.SubElement(root, 'mxCell', {
        'id': 'innate_container',
        'value': 'Innate Layer (Deterministic, &lt;1ms)',
        'style': layer_style,
        'vertex': '1',
        'parent': 'plc_container'
    }).append(ET.Element('mxGeometry', {'x': '20', 'y': '50', 'width': '160', 'height': '220', 'as': 'geometry'}))

    # Innate Layer Components
    ET.SubElement(root, 'mxCell', {
        'id': 'exec_mon',
        'value': 'Execution Monitor<br/>(Scan Cycle Latency)',
        'style': comp_style,
        'vertex': '1',
        'parent': 'innate_container'
    }).append(ET.Element('mxGeometry', {'x': '15', 'y': '40', 'width': '130', 'height': '45', 'as': 'geometry'}))

    ET.SubElement(root, 'mxCell', {
        'id': 'mem_ver',
        'value': 'Memory Integrity Verifier<br/>(Truncated SHA-256)',
        'style': comp_style,
        'vertex': '1',
        'parent': 'innate_container'
    }).append(ET.Element('mxGeometry', {'x': '15', 'y': '100', 'width': '130', 'height': '45', 'as': 'geometry'}))

    ET.SubElement(root, 'mxCell', {
        'id': 'dfa_prot',
        'value': 'Protocol DFA<br/>(Modbus TCP Validation)',
        'style': comp_style,
        'vertex': '1',
        'parent': 'innate_container'
    }).append(ET.Element('mxGeometry', {'x': '15', 'y': '160', 'width': '130', 'height': '45', 'as': 'geometry'}))

    # 1.2 Adaptive Layer Container
    ET.SubElement(root, 'mxCell', {
        'id': 'adaptive_container',
        'value': 'Adaptive Layer (Incremental ML)',
        'style': layer_style,
        'vertex': '1',
        'parent': 'plc_container'
    }).append(ET.Element('mxGeometry', {'x': '200', 'y': '50', 'width': '160', 'height': '220', 'as': 'geometry'}))

    # Adaptive Layer Components
    ET.SubElement(root, 'mxCell', {
        'id': 'hoeffding',
        'value': 'Hoeffding Trees Ensemble<br/>(5 Trees, Depth 8)',
        'style': comp_style,
        'vertex': '1',
        'parent': 'adaptive_container'
    }).append(ET.Element('mxGeometry', {'x': '15', 'y': '40', 'width': '130', 'height': '45', 'as': 'geometry'}))

    ET.SubElement(root, 'mxCell', {
        'id': 'naive_bayes',
        'value': 'Incremental Naive Bayes<br/>(Welford\'s Stats)',
        'style': comp_style,
        'vertex': '1',
        'parent': 'adaptive_container'
    }).append(ET.Element('mxGeometry', {'x': '15', 'y': '100', 'width': '130', 'height': '45', 'as': 'geometry'}))

    ET.SubElement(root, 'mxCell', {
        'id': 'fusion',
        'value': 'Weighted Fusion &amp; Threshold<br/>(S = 0.6*HT + 0.4*NB)',
        'style': comp_style,
        'vertex': '1',
        'parent': 'adaptive_container'
    }).append(ET.Element('mxGeometry', {'x': '15', 'y': '160', 'width': '130', 'height': '45', 'as': 'geometry'}))

    # 1.3 Memory and Quarantine System
    ET.SubElement(root, 'mxCell', {
        'id': 'mem_container',
        'value': 'Immunological Memory &amp; Self-Registry',
        'style': layer_style,
        'vertex': '1',
        'parent': 'plc_container'
    }).append(ET.Element('mxGeometry', {'x': '20', 'y': '290', 'width': '340', 'height': '310', 'as': 'geometry'}))

    ET.SubElement(root, 'mxCell', {
        'id': 'sig_db',
        'value': 'Threat Signature DB<br/>(77-byte L2 Store)',
        'style': db_style,
        'vertex': '1',
        'parent': 'mem_container'
    }).append(ET.Element('mxGeometry', {'x': '20', 'y': '40', 'width': '120', 'height': '70', 'as': 'geometry'}))

    ET.SubElement(root, 'mxCell', {
        'id': 'self_reg',
        'value': 'Dynamic Self-Registry<br/>(Online GMM, K &le; 8)',
        'style': comp_style,
        'vertex': '1',
        'parent': 'mem_container'
    }).append(ET.Element('mxGeometry', {'x': '200', 'y': '40', 'width': '120', 'height': '60', 'as': 'geometry'}))

    ET.SubElement(root, 'mxCell', {
        'id': 'quar_buf',
        'value': 'Quarantine Buffer<br/>(Active Threat Registry)',
        'style': quar_style,
        'vertex': '1',
        'parent': 'mem_container'
    }).append(ET.Element('mxGeometry', {'x': '90', 'y': '140', 'width': '160', 'height': '50', 'as': 'geometry'}))

    ET.SubElement(root, 'mxCell', {
        'id': 'l1_cache',
        'value': 'L1 Active Cache<br/>(128 Records in RAM)',
        'style': comp_style,
        'vertex': '1',
        'parent': 'mem_container'
    }).append(ET.Element('mxGeometry', {'x': '20', 'y': '230', 'width': '120', 'height': '50', 'as': 'geometry'}))

    # 2. HMI / Web Console Container
    ET.SubElement(root, 'mxCell', {
        'id': 'hmi_container',
        'value': 'Supervisory HMI &amp; Web Console (neoflame.tech)',
        'style': hmi_style,
        'vertex': '1',
        'parent': '1'
    }).append(ET.Element('mxGeometry', {'x': '460', 'y': '40', 'width': '320', 'height': '620', 'as': 'geometry'}))

    # Web Console Components
    ET.SubElement(root, 'mxCell', {
        'id': 'hmi_dashboard',
        'value': 'Security Dashboard (CPU &amp; Latency Metrics)',
        'style': hmi_comp_style,
        'vertex': '1',
        'parent': 'hmi_container'
    }).append(ET.Element('mxGeometry', {'x': '20', 'y': '50', 'width': '280', 'height': '45', 'as': 'geometry'}))

    ET.SubElement(root, 'mxCell', {
        'id': 'hmi_automl',
        'value': 'AutoML Panel (Isolation Forest/Autoencoder)',
        'style': hmi_comp_style,
        'vertex': '1',
        'parent': 'hmi_container'
    }).append(ET.Element('mxGeometry', {'x': '20', 'y': '120', 'width': '280', 'height': '45', 'as': 'geometry'}))

    ET.SubElement(root, 'mxCell', {
        'id': 'hmi_incidents',
        'value': 'Incident Registry (Supervised Adaptation UI)',
        'style': hmi_comp_style,
        'vertex': '1',
        'parent': 'hmi_container'
    }).append(ET.Element('mxGeometry', {'x': '20', 'y': '190', 'width': '280', 'height': '45', 'as': 'geometry'}))

    ET.SubElement(root, 'mxCell', {
        'id': 'hmi_hazop',
        'value': 'HAZOP / LOPA Risk &amp; Hazard Matrix',
        'style': hmi_comp_style,
        'vertex': '1',
        'parent': 'hmi_container'
    }).append(ET.Element('mxGeometry', {'x': '20', 'y': '260', 'width': '280', 'height': '45', 'as': 'geometry'}))

    ET.SubElement(root, 'mxCell', {
        'id': 'hmi_topology',
        'value': 'OT Asset Topology &amp; Connections',
        'style': hmi_comp_style,
        'vertex': '1',
        'parent': 'hmi_container'
    }).append(ET.Element('mxGeometry', {'x': '20', 'y': '330', 'width': '280', 'height': '45', 'as': 'geometry'}))

    # Connections / Edges (Note parent="1" for root level coordinates, references to nested elements are resolved automatically by draw.io)
    
    # Feature Extraction (Innate -> Adaptive)
    ET.SubElement(root, 'mxCell', {
        'id': 'e1',
        'value': 'Feature Vector x_i',
        'style': edge_style,
        'edge': '1',
        'parent': '1',
        'source': 'exec_mon',
        'target': 'hoeffding'
    }).append(ET.Element('mxGeometry', {'relative': '1', 'as': 'geometry'}))

    # Anomaly Alert (Innate -> Quarantine)
    ET.SubElement(root, 'mxCell', {
        'id': 'e2',
        'value': 'Anomaly Detected',
        'style': alert_edge_style,
        'edge': '1',
        'parent': '1',
        'source': 'dfa_prot',
        'target': 'quar_buf'
    }).append(ET.Element('mxGeometry', {'relative': '1', 'as': 'geometry'}))

    # ML Anomaly Alert (Adaptive Fusion -> Quarantine)
    ET.SubElement(root, 'mxCell', {
        'id': 'e3',
        'value': 'Score S > Theta',
        'style': alert_edge_style,
        'edge': '1',
        'parent': '1',
        'source': 'fusion',
        'target': 'quar_buf'
    }).append(ET.Element('mxGeometry', {'relative': '1', 'as': 'geometry'}))

    # Quarantine -> HMI
    ET.SubElement(root, 'mxCell', {
        'id': 'e4',
        'value': 'S7 Connection (Quarantined Anomaly)',
        'style': hmi_edge_style,
        'edge': '1',
        'parent': '1',
        'source': 'quar_buf',
        'target': 'hmi_incidents'
    }).append(ET.Element('mxGeometry', {'relative': '1', 'as': 'geometry'}))

    # HMI Validation -> Self-Registry (Legitimate)
    ET.SubElement(root, 'mxCell', {
        'id': 'e5',
        'value': 'Legitimate State Update',
        'style': hmi_edge_style,
        'edge': '1',
        'parent': '1',
        'source': 'hmi_incidents',
        'target': 'self_reg'
    }).append(ET.Element('mxGeometry', {'relative': '1', 'as': 'geometry'}))

    # HMI Validation -> Signature DB (Malicious threat)
    ET.SubElement(root, 'mxCell', {
        'id': 'e6',
        'value': 'Confirmed Threat Signature',
        'style': hmi_edge_style,
        'edge': '1',
        'parent': '1',
        'source': 'hmi_incidents',
        'target': 'sig_db'
    }).append(ET.Element('mxGeometry', {'relative': '1', 'as': 'geometry'}))

    # Cache transitions
    ET.SubElement(root, 'mxCell', {
        'id': 'e7',
        'value': 'L1 Cache Hit',
        'style': edge_style,
        'edge': '1',
        'parent': '1',
        'source': 'quar_buf',
        'target': 'l1_cache'
    }).append(ET.Element('mxGeometry', {'relative': '1', 'as': 'geometry'}))

    ET.SubElement(root, 'mxCell', {
        'id': 'e8',
        'value': 'LRU Eviction to L2 Store',
        'style': edge_style,
        'edge': '1',
        'parent': '1',
        'source': 'l1_cache',
        'target': 'sig_db'
    }).append(ET.Element('mxGeometry', {'relative': '1', 'as': 'geometry'}))

    # Save to file
    xml_str = ET.tostring(mxfile, encoding='utf-8')
    docs_dir = 'c:/Users/iaki/Documents/GitHub/plc-hmi-automl-demo/docs'
    os.makedirs(docs_dir, exist_ok=True)
    file_path = os.path.join(docs_dir, 'neoflame_architecture.drawio')
    with open(file_path, 'wb') as f:
        f.write(xml_str)
    print(f"Draw.io file created successfully at: {file_path}")

if __name__ == '__main__':
    create_drawio()
