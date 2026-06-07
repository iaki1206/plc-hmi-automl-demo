/**
 * usePlcTelemetry — Hook React pentru streamul LMF-TR
 * ---------------------------------------------------------------------------
 * Se conectează la canalul WebSocket /api/ws/plc și primește telemetrie
 * în timp real de la modulul de securitate co-rezident LMF-TR.
 *
 * Features:
 *   - Reconectare automată cu backoff exponențial (500ms → 30s)
 *   - Canal bidirecțional: suportă trimiterea de SafetyCommands
 *   - Stare de calibrare vizibilă în hook
 *   - Zero dependențe externe (vanilla WebSocket API)
 *
 * Utilizare:
 *   const { snapshots, latestByPlc, connected, sendSafetyCommand } = usePlcTelemetry();
 */

import { useEffect, useState, useRef, useCallback } from "react";

// ─── Tipuri (mirror din server/plcS7Service.ts) ──────────────────────────────

export interface PlcDbBlock {
  db_number: number;
  name: string;
  memory_integrity_score: number; // 0.0 – 1.0
  statistical_deviation: number; // σ față de baseline
  z_score: number;
  checksum_valid: boolean;
  checksum_crc32: number;
  changed_words: number;
  region_size_words: number;
}

export interface PlcSecurityEvent {
  level: "INFO" | "WARN" | "CRITICAL";
  code: string;
  message: string;
  timestamp_us: number;
}

export interface PlcTelemetry {
  timestamp: string;
  module_id: string;
  plc_id: string;
  platform_id: string;
  ob_cycle_time_ms: number;
  ob_cycle_time_max_ms: number;
  db_blocks: PlcDbBlock[];
  security_events: PlcSecurityEvent[];
  self_diag: {
    wcet_max_us: number;
    skipped_slots: number;
    calibration_cycles_remaining: number;
    mode: "CALIBRATING" | "MONITORING" | "DEGRADED" | "SAFE_MODE";
  };
}

export type SafetyCommandType =
  | "RECALIBRATE"
  | "SET_THRESHOLD"
  | "FORCE_SAFE_MODE"
  | "RESUME_NORMAL"
  | "EXPORT_SNAPSHOT";

// ─── Hook ────────────────────────────────────────────────────────────────────

const MAX_HISTORY = 60; // Număr maxim de snapshot-uri păstrate per PLC

export function usePlcTelemetry() {
  // Ultimul snapshot per PLC-ID
  const [latestByPlc, setLatestByPlc] = useState<Record<string, PlcTelemetry>>(
    {}
  );
  // Istoric snapshot-uri (toate PLC-urile, max MAX_HISTORY)
  const [history, setHistory] = useState<PlcTelemetry[]>([]);
  const [connected, setConnected] = useState(false);
  const [lastCommandAck, setLastCommandAck] = useState<{
    plc_id: string;
    command: string;
    success: boolean;
  } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const stoppedRef = useRef(false);
  const attemptRef = useRef(0);
  const reconnectTimerRef = useRef<number | null>(null);

  const connect = useCallback(() => {
    if (stoppedRef.current) return;

    const protocol = window.location.protocol === "https:" ? "wss" : "ws";
    const url = `${protocol}://${window.location.host}/api/ws/plc`;

    try {
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        attemptRef.current = 0;
      };

      ws.onmessage = ev => {
        try {
          const msg = JSON.parse(String(ev.data));

          if (msg?.type === "plc_telemetry" && msg.data) {
            const snap = msg.data as PlcTelemetry;

            setLatestByPlc(prev => ({ ...prev, [snap.plc_id]: snap }));
            setHistory(prev => {
              const next = [...prev, snap];
              return next.length > MAX_HISTORY
                ? next.slice(next.length - MAX_HISTORY)
                : next;
            });
          }

          if (msg?.type === "command_ack") {
            setLastCommandAck({
              plc_id: msg.plc_id,
              command: msg.command,
              success: msg.success,
            });
          }
        } catch {
          /* ignore malformed */
        }
      };

      ws.onclose = () => {
        setConnected(false);
        wsRef.current = null;
        if (!stoppedRef.current) {
          const delay = Math.min(
            500 * Math.pow(2, Math.min(attemptRef.current, 6)),
            30000
          );
          attemptRef.current += 1;
          reconnectTimerRef.current = window.setTimeout(connect, delay);
        }
      };

      ws.onerror = () => {
        try {
          ws.close();
        } catch {
          /* ignore */
        }
      };
    } catch {
      if (!stoppedRef.current) {
        const delay = Math.min(
          500 * Math.pow(2, Math.min(attemptRef.current, 6)),
          30000
        );
        attemptRef.current += 1;
        reconnectTimerRef.current = window.setTimeout(connect, delay);
      }
    }
  }, []);

  useEffect(() => {
    stoppedRef.current = false;
    connect();

    return () => {
      stoppedRef.current = true;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      try {
        wsRef.current?.close();
      } catch {
        /* ignore */
      }
      wsRef.current = null;
    };
  }, [connect]);

  // Funcție pentru trimiterea de comenzi de siguranță la server
  const sendSafetyCommand = useCallback(
    (
      plcId: string,
      command: SafetyCommandType,
      params?: Record<string, number>
    ) => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        console.warn("[LMF-TR] Cannot send command — WebSocket not connected");
        return false;
      }
      try {
        ws.send(
          JSON.stringify({
            type: "safety_command",
            plc_id: plcId,
            command,
            params,
          })
        );
        return true;
      } catch {
        return false;
      }
    },
    []
  );

  // Calculează cel mai mare scor de integritate global (cel mai slab DB din toate PLC-urile)
  const globalMinIntegrity = Object.values(latestByPlc).reduce((min, snap) => {
    const lowestDb = Math.min(
      ...snap.db_blocks.map(db => db.memory_integrity_score)
    );
    return Math.min(min, lowestDb);
  }, 1.0);

  // Numără evenimentele critice active
  const activeCriticalEvents = Object.values(latestByPlc).flatMap(snap =>
    snap.security_events.filter(e => e.level === "CRITICAL")
  );

  // Starea generală de calibrare
  const isCalibrating = Object.values(latestByPlc).some(
    snap => snap.self_diag.mode === "CALIBRATING"
  );

  return {
    latestByPlc, // { "S7-1500-01": PlcTelemetry, ... }
    history, // Array cu ultimele MAX_HISTORY snapshot-uri
    connected, // boolean — conexiune WS activă
    globalMinIntegrity, // 0.0 – 1.0 — cel mai slab scor de integritate
    activeCriticalEvents, // Array<PlcSecurityEvent> — alerte active
    isCalibrating, // boolean — cel puțin un PLC în calibrare
    lastCommandAck, // Ultimul răspuns la o comandă SafetyCmd
    sendSafetyCommand, // (plcId, command, params?) => boolean
  };
}
