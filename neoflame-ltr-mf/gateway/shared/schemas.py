"""
HermesFlame — Shared Schemas
=========================
Protocol-agnostic data contracts used by both layers.
"""

from dataclasses import dataclass, field
from typing import Literal, Optional


@dataclass
class TrafficRecord:
    """Parsed and normalised traffic record from ingestion."""
    timestamp:      str
    source_ip:      str
    target_ip:      str
    protocol:       str
    function_code:  str
    packet_size:    int
    raw_payload:    bytes = field(repr=False)


@dataclass
class AlertEvent:
    """Alert published by either layer on the shared message bus."""
    source_ip:           str
    target_ip:           str
    protocol:            str
    anomaly_score:       float
    ensemble_breakdown:  dict[str, float]
    shap_contributions:  list[dict]
    layer:               Literal["adaptive", "innate"]  # Which layer fired
    # innate layer fields (None when layer == "adaptive")
    innate_threat_type:  Optional[str] = None
    innate_latency_us:   Optional[int] = None
