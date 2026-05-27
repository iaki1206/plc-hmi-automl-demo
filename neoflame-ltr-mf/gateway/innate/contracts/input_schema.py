"""
Innate Layer — Input Contract
=============================
⚠️  FUTURE DESIGN — Not yet implemented.

Defines the input packet the Innate Layer will consume.
This schema is derived from PLC scan cycle data (Modbus/S7comm blocks).
"""

from dataclasses import dataclass, field
from typing import Literal


@dataclass
class InnateInputPacket:
    """
    Minimal PLC-cycle packet consumed by the Innate Layer.
    Typically produced at every PLC scan (1–10 ms cycle).
    """
    timestamp_us:     int             # Microsecond-precision timestamp
    plc_ip:           str             # PLC IP address
    register_address: int             # Modbus holding register or S7 DB address
    raw_value:        int             # Raw register value (uint16 / uint32)
    function_code:    int             # Modbus function code (e.g. 3=Read, 6=WriteSingle)
    is_write:         bool            # True if this is a write operation
    block_hash:       str             # SHA-256 of the PLC OB/FB block at scan time
    protocol:         Literal["modbus", "s7comm", "dnp3", "profinet"]
