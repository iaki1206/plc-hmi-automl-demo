import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const viteModulePath = path.resolve(import.meta.dirname, "_core", "vite.ts");

describe("server/_core/vite.ts", () => {
  it("lazy loads Vite so production runtime does not require dev-only packages", () => {
    const source = fs.readFileSync(viteModulePath, "utf8");

    expect(source).toContain('import("vite")');
    expect(source).toContain('import("../../vite.config")');
    expect(source).not.toContain('from "vite"');
    expect(source).not.toContain('import viteConfig from "../../vite.config"');
  });
});
