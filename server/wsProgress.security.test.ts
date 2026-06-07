import { createServer } from "http";
import { describe, expect, it, vi } from "vitest";
import { WebSocket } from "ws";

describe("wsProgress (security)", () => {
  it("closes on oversized messages", async () => {
    vi.resetModules();
    const { initWebSocketServer } = await import("./wsProgress");
    const httpServer = createServer((_req, res) => res.end("ok"));
    initWebSocketServer(httpServer);

    await new Promise<void>(resolve => httpServer.listen(0, resolve));
    const port = (httpServer.address() as any).port as number;

    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/progress`);
    await new Promise<void>((resolve, reject) => {
      ws.once("open", resolve);
      ws.once("error", reject);
    });

    const closed = new Promise<number>(resolve => {
      ws.once("close", code => resolve(code));
    });
    ws.send("x".repeat(5000));

    expect(await closed).toBe(1009);
    httpServer.close();
  });

  it("acknowledges valid subscriptions", async () => {
    vi.resetModules();
    const { initWebSocketServer } = await import("./wsProgress");
    const httpServer = createServer((_req, res) => res.end("ok"));
    initWebSocketServer(httpServer);

    await new Promise<void>(resolve => httpServer.listen(0, resolve));
    const port = (httpServer.address() as any).port as number;

    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/progress`);
    await new Promise<void>((resolve, reject) => {
      ws.once("open", resolve);
      ws.once("error", reject);
    });

    const msg = new Promise<string>((resolve, reject) => {
      ws.once("message", data => resolve(data.toString()));
      ws.once("error", reject);
    });
    ws.send(JSON.stringify({ type: "subscribe", datasetId: 123 }));

    expect(await msg).toBe(
      JSON.stringify({ type: "subscribed", datasetId: 123 })
    );
    ws.close();
    httpServer.close();
  });

  it("supports dashboard channel at /api/ws and broadcasts activeThreats", async () => {
    vi.resetModules();
    const { initWebSocketServer, broadcastActiveThreats } = await import(
      "./wsProgress"
    );
    const httpServer = createServer((_req, res) => res.end("ok"));
    initWebSocketServer(httpServer);

    await new Promise<void>(resolve => httpServer.listen(0, resolve));
    const port = (httpServer.address() as any).port as number;

    const ws = new WebSocket(`ws://127.0.0.1:${port}/api/ws`);
    const firstMsg = new Promise<string>((resolve, reject) => {
      ws.once("message", data => resolve(data.toString()));
      ws.once("error", reject);
    });

    expect(JSON.parse(await firstMsg)).toEqual({
      type: "connected",
      channel: "dashboard",
    });

    const nextMsg = new Promise<any>((resolve, reject) => {
      ws.once("message", data => resolve(JSON.parse(data.toString())));
      ws.once("error", reject);
    });

    broadcastActiveThreats(7);
    await expect(nextMsg).resolves.toEqual({
      type: "activeThreats",
      activeThreats: 7,
    });

    ws.close();
    httpServer.close();
  });
});
