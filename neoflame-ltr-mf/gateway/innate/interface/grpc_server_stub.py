"""
Innate Layer — gRPC Server Skeleton (STUB)
==========================================
⚠️  NOT IMPLEMENTED — Future gRPC interface for Innate Layer.

When implemented, this server will:
  - Accept InnateInputPacket messages from PLC-side agents (protobuf)
  - Return InnateDecision responses within the PLC scan cycle budget
  - Publish decisions to the shared message bus for Adaptive Layer correlation

Proto definition (future):
  service InnateDetectionService {
    rpc Detect (InnateInputPacket) returns (InnateDecision);
    rpc StreamDetect (stream InnateInputPacket) returns (stream InnateDecision);
  }
"""

import warnings


class InnateGRPCServerStub:
    """
    STUB: gRPC server skeleton for the Innate Layer.
    NOT IMPLEMENTED.
    """

    def __init__(self, host: str = "0.0.0.0", port: int = 50051):
        self.host = host
        self.port = port
        warnings.warn(
            "[InnateLayer] InnateGRPCServerStub is not yet implemented.",
            UserWarning,
            stacklevel=2,
        )

    def start(self) -> None:
        raise NotImplementedError(
            "Innate Layer gRPC server is not yet implemented. "
            "See innate/README.md for the planned interface contract."
        )
