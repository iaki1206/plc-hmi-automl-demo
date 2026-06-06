# HermesFlame — Innate Layer (Future Extension)

> **Status: Design-only — NOT production, NOT evaluated on HAI 21.03**

## What is the Innate Layer?

The Innate Layer is a conceptual design for an embedded, near-PLC detection component
intended to complement the Adaptive Layer with sub-millisecond structural threat detection.

It is **not currently deployed** and has **not been evaluated on any dataset**.

## Planned components (not yet implemented)

| Component                  | Technology             | Status    |
|----------------------------|------------------------|-----------|
| Hoeffding Tree Classifier  | Incremental ML         | Stub only |
| Incremental Naive Bayes    | Streaming classifier   | Stub only |
| SHA-256 Integrity Checker  | Cryptographic          | Stub only |
| Protocol State DFA         | Finite Automaton       | Stub only |
| gRPC Interface             | gRPC / protobuf        | Stub only |

## Integration with the Adaptive Layer

When implemented, the Innate Layer will publish `InnateDecision` events on the
message bus. The Adaptive Layer will correlate these with its own detections.
The Adaptive Layer operates independently and does not depend on the Innate Layer.
