export type AssetCategory = {
  total: number;
  online: number;
  offline: number;
};

export type AssetsState = {
  total: number;
  online: number;
  offline: number;
  categories: {
    plcs: AssetCategory;
    hmis: AssetCategory;
    sensors: AssetCategory;
  };
  status: 'stable' | 'degraded' | 'critical';
};

// Starea inițială conform specificațiilor
export const initialAssetsState: AssetsState = {
  total: 24,
  online: 22,
  offline: 2,
  categories: {
    plcs: { total: 4, online: 4, offline: 0 },
    hmis: { total: 2, online: 2, offline: 0 },
    sensors: { total: 18, online: 16, offline: 2 }
  },
  status: 'stable'
};
