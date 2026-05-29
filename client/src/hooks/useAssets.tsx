import { useMemo } from "react";
import { useOperationMode } from "./useOperationMode";

export interface AssetMetrics {
  total: number;
  online: number;
  plcs: number;
  hmis: number;
  sensors: number;
  traffic: {
    mbps: number;
    pps: number;
    latency: number;
  };
  anomalies: {
    rate: number;
    critical: number;
    moderate: number;
  };
  uptime: string;
}

export function useAssets(): AssetMetrics {
  const { mode } = useOperationMode();

  return useMemo(() => {
    switch (mode) {
      case "hai":
        return {
          total: 24,
          online: 22,
          plcs: 4,
          hmis: 2,
          sensors: 18,
          traffic: { mbps: 45.2, pps: 1250, latency: 2.4 },
          anomalies: { rate: 10.2, critical: 3, moderate: 8 },
          uptime: "7d 14h 32m",
        };
      case "swat":
        return {
          total: 51,
          online: 49,
          plcs: 6,
          hmis: 3,
          sensors: 42,
          traffic: { mbps: 78.5, pps: 3400, latency: 1.8 },
          anomalies: { rate: 15.7, critical: 5, moderate: 12 },
          uptime: "14d 02h 15m",
        };
      case "live":
      default:
        return {
          total: 0,
          online: 0,
          plcs: 0,
          hmis: 0,
          sensors: 0,
          traffic: { mbps: 0, pps: 0, latency: 0 },
          anomalies: { rate: 0, critical: 0, moderate: 0 },
          uptime: "0d 0h 0m",
        };
    }
  }, [mode]);
}
