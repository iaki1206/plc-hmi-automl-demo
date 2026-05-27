"""
Innate Layer — Output Contract
===============================
⚠️  FUTURE DESIGN — Not yet implemented.

Defines the decision event published by the Innate Layer.
"""

from dataclasses import dataclass, field
from typing import Literal, Optional


@dataclass
class InnateDecision:
    """
    Threat decision emitted by the Innate Layer within the PLC scan cycle.
    Published on the shared message bus for correlation with the Adaptive Layer.
    """
    timestamp_us:    int
    plc_ip:          str
    threat_detected: bool
    threat_type:     Literal[
        "integrity_violation",    # SHA-256 block hash mismatch
        "dfa_violation",          # Protocol state machine violation
        "incremental_anomaly",    # Hoeffding Tree / Incremental NB detection
        "none",
    ]
    confidence:      float          # 0.0 – 1.0
    latency_us:      int            # Detection latency in microseconds
    explanation:     Optional[str]  # Feature or rule that triggered detection
    layer:           Literal["innate"] = "innate"   # Always "innate"
