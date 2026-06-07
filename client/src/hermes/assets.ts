import { OperationModeID } from "./operationMode";

export interface AssetCategory {
  total: number;
  online: number;
  offline: number;
}

export interface AssetsState {
  total: number;
  online: number;
  offline: number;
  categories: {
    plcs: AssetCategory;
    hmis: AssetCategory;
    sensors: AssetCategory;
  };
  status: "standby" | "optimal" | "stable" | "degraded";
}

// Helper pentru calcularea automată a online/offline (92% online conform cerinței)
const calculateAssets = (
  total: number,
  plcs: number,
  hmis: number,
  sensors: number
): AssetsState => {
  if (total === 0) {
    return {
      total: 0,
      online: 0,
      offline: 0,
      categories: {
        plcs: { total: 0, online: 0, offline: 0 },
        hmis: { total: 0, online: 0, offline: 0 },
        sensors: { total: 0, online: 0, offline: 0 },
      },
      status: "standby",
    };
  }

  const online = Math.floor(total * 0.92);
  const offline = total - online;

  return {
    total,
    online,
    offline,
    categories: {
      plcs: { total: plcs, online: plcs, offline: 0 },
      hmis: { total: hmis, online: hmis, offline: 0 },
      sensors: { total: sensors, online: sensors - offline, offline },
    },
    status: offline > 0 ? "degraded" : "optimal",
  };
};

export const ASSETS_DATA: Record<OperationModeID, AssetsState> = {
  live: calculateAssets(0, 0, 0, 0),
  hai: calculateAssets(24, 4, 2, 18),
  swat: calculateAssets(51, 6, 3, 42),
};
