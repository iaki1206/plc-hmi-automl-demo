import { OperationModeID } from "./operationMode";

export interface SystemState {
  uptime: string;
  integrity: number;
  status: "standby" | "stable" | "degraded";
}

export const SYSTEM_DATA: Record<OperationModeID, SystemState> = {
  live: {
    uptime: "0d 00h 00m",
    integrity: 0,
    status: "standby",
  },
  hai: {
    uptime: "7d 14h 32m",
    integrity: 94,
    status: "stable",
  },
  swat: {
    uptime: "14d 02h 15m",
    integrity: 89,
    status: "stable",
  },
};
