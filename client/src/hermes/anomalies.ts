import { OperationModeID } from "./operationMode";

export interface AnomaliesState {
  rate: number;
  critical: number;
  moderate: number;
  score: number;
}

export const ANOMALIES_DATA: Record<OperationModeID, AnomaliesState> = {
  live: {
    rate: 0,
    critical: 0,
    moderate: 0,
    score: 0,
  },
  hai: {
    rate: 10.2,
    critical: 3,
    moderate: 8,
    score: 34.5,
  },
  swat: {
    rate: 15.7,
    critical: 5,
    moderate: 12,
    score: 48.2,
  },
};
