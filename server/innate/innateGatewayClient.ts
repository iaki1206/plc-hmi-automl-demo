/**
 * NeoFlame — Innate Layer Gateway Client (TypeScript stub)
 *
 * ⚠️  FUTURE DESIGN — NOT implemented, NOT production.
 * NOT evaluated on HAI 21.03 or any other dataset.
 *
 * When the Innate Layer is implemented, this client will:
 *   1. Connect via gRPC to the embedded Innate Layer service.
 *   2. Forward PLC scan packets for sub-millisecond structural threat detection.
 *   3. Correlate InnateDecision events with AdaptiveEnsembleResult for
 *      multi-layer alert fusion.
 *
 * The Adaptive Layer operates fully independently of this client.
 * This stub is present only to define the future integration boundary.
 */

export interface InnateInputPacket {
  timestampUs:      number;
  plcIp:            string;
  registerAddress:  number;
  rawValue:         number;
  functionCode:     number;
  isWrite:          boolean;
  blockHash:        string;
  protocol:         "modbus" | "s7comm" | "dnp3" | "profinet";
}

export interface InnateDecision {
  timestampUs:     number;
  plcIp:           string;
  threatDetected:  boolean;
  threatType:      "integrity_violation" | "dfa_violation" | "incremental_anomaly" | "none";
  confidence:      number;
  latencyUs:       number;
  explanation:     string | null;
  layer:           "innate";
}

/**
 * ⚠️  STUB — Always throws. Innate Layer is not yet implemented.
 */
export async function callInnateDetect(
  _packet: InnateInputPacket,
): Promise<InnateDecision> {
  throw new Error(
    "[InnateLayer] InnateGatewayClient is not yet implemented. " +
    "The Innate Layer is a future embedded component and has not been " +
    "evaluated on HAI 21.03. See innate/README.md."
  );
}
