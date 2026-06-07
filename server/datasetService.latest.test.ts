import { describe, expect, it, vi } from "vitest";

vi.mock("./db", () => {
  return {
    getDb: vi.fn(),
  };
});

vi.mock("drizzle-orm", async importOriginal => {
  const mod = await importOriginal<any>();
  return {
    ...mod,
    desc: (arg: unknown) => ({ __desc: arg }),
  };
});

import { getDatasetStatistics, getLatestDataset } from "./datasetService";
import { getDb } from "./db";

function createDbMock(returnRows: any[]) {
  const chain: any = {};
  chain.from = vi.fn(() => chain);
  chain.orderBy = vi.fn(arg => {
    chain._orderByArg = arg;
    return chain;
  });
  chain.limit = vi.fn(() => returnRows);
  const db: any = {
    select: vi.fn(() => chain),
  };
  return { db, chain };
}

describe("server/datasetService latest ordering", () => {
  it("uses descending order for statistics", async () => {
    const { db, chain } = createDbMock([
      {
        totalSamples: 3,
        normalSamples: 2,
        attackSamples: 1,
        datasetType: "nsl-kdd",
        classDistribution: '{"normal":2,"neptune":1}',
      },
    ]);
    (getDb as any).mockResolvedValue(db);

    const stats = await getDatasetStatistics();

    expect(chain.orderBy).toHaveBeenCalledTimes(1);
    expect(chain._orderByArg).toHaveProperty("__desc");
    expect(stats.totalSamples).toBe(3);
    expect(stats.datasetType).toBe("nsl-kdd");
    expect(stats.classDistribution).toEqual({ normal: 2, neptune: 1 });
  });

  it("uses descending order for latest dataset", async () => {
    const { db, chain } = createDbMock([
      {
        features: "[[1,2],[3,4]]",
        labels: "[0,1]",
      },
    ]);
    (getDb as any).mockResolvedValue(db);

    const latest = await getLatestDataset();

    expect(chain.orderBy).toHaveBeenCalledTimes(1);
    expect(chain._orderByArg).toHaveProperty("__desc");
    expect(latest).toEqual({
      features: [
        [1, 2],
        [3, 4],
      ],
      labels: [0, 1],
    });
  });
});
