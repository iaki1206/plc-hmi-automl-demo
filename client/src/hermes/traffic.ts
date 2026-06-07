import { OperationModeID } from "./operationMode";

export interface TrafficState {
  mbps: number;
  pps: number;
  latency: number;
  capacity: number;
}

export const TRAFFIC_DATA: Record<OperationModeID, TrafficState> = {
  live: {
    mbps: 0,
    pps: 0,
    latency: 0,
    capacity: 0,
  },
  hai: {
    mbps: 45.2,
    pps: 1250,
    latency: 2.4,
    capacity: 67,
  },
  swat: {
    mbps: 78.5,
    pps: 3400,
    latency: 1.8,
    capacity: 82,
  },
};
