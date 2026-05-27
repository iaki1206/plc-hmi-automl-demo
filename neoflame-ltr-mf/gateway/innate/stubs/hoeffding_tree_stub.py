"""
Innate Layer — Hoeffding Tree + Incremental NB Classifier (STUB)
================================================================
⚠️  NOT IMPLEMENTED — Future extension, not evaluated on HAI 21.03.

This stub defines the interface contract for the incremental classifier
that will run embedded near the PLC scan cycle.

Target latency:  < 1 ms per inference
Target hardware: Raspberry Pi 4 / Jetson Nano class devices
"""

from __future__ import annotations
import warnings
from innate.contracts.input_schema import InnateInputPacket
from innate.contracts.output_schema import InnateDecision


class HoeffdingTreeClassifierStub:
    """
    STUB: Incremental Hoeffding Tree + Incremental Naive Bayes ensemble.

    When implemented, this class will:
      1. Maintain a Hoeffding Tree that learns incrementally from PLC scan data
         without retraining from scratch.
      2. Combine tree prediction with Incremental Naive Bayes for robustness.
      3. Use the Hoeffding bound ε = sqrt(ln(1/δ) / 2n) for split decisions.

    NOT YET IMPLEMENTED — interface contract only.
    """

    def __init__(self, delta: float = 0.01):
        self.delta = delta
        self._n_samples_seen = 0
        warnings.warn(
            "[InnateLayer] HoeffdingTreeClassifierStub is a design stub. "
            "It is NOT implemented and has NOT been evaluated on HAI 21.03 "
            "or any other dataset.",
            UserWarning,
            stacklevel=2,
        )

    def partial_fit(self, packet: InnateInputPacket) -> None:
        """
        Incrementally update the model with one PLC scan packet.
        NOT IMPLEMENTED.
        """
        raise NotImplementedError(
            "Innate Layer Hoeffding Tree is not yet implemented. "
            "See innate/README.md for design intent."
        )

    def predict(self, packet: InnateInputPacket) -> InnateDecision:
        """
        Predict anomaly from a single PLC scan packet.
        NOT IMPLEMENTED — returns a no-threat stub decision.
        """
        raise NotImplementedError(
            "Innate Layer Hoeffding Tree is not yet implemented."
        )
