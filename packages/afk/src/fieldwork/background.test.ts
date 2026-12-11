import { afterEach, describe, expect, it, vi } from "vitest";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { backgroundStatus, stopBackground, startBackground, restartBackground } from "./background.js";
import { SettingsStore } from "./settings.js";
import { DEFAULT_PORT, startFieldwork } from "./server.js";
import { createServer } from "node:net";

const cleanup: (() => Promise<unknown>)[] = [];
afterEach(async () => {
  for (const action of cleanup.reverse()) await action();
  cleanup.length = 0;
  vi.restoreAllMocks();
});
async function home() {
  const directory = await mkdtemp(resolve(tmpdir(), "afk-background-test-"));
  cleanup.push(() => rm(directory, { recursive: true, force: true }));
  await mkdir(resolve(directory, ".afk/background"), { recursive: true });
  return directory;
}

describe("background instance verification", () => {
  it("reports a missing background instance without loading settings", async () => {
    const directory = await home();
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    await backgroundStatus(directory);
    await stopBackground(directory);
    expect(log.mock.calls.flat()).toEqual(["AFK background is not running.", "AFK background is not running."]);
  });

  it("reports an authenticated server URL and process", async () => {
    const directory = await home();
    const app = await startFieldwork(new SettingsStore(directory));
    cleanup.push(app.close);
    await writeFile(resolve(directory, ".afk/background/server.json"), JSON.stringify({ pid: process.pid, url: app.url, token: app.token }));
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    await backgroundStatus(directory);
    expect(log.mock.calls[0]?.[0]).toContain(app.url);
    expect(log.mock.calls[0]?.[0]).toContain(`PID: ${process.pid}`);
    expect(log.mock.calls[0]?.[0]).toMatch(/Memory \(RSS\): \d+\.\d MiB/);
    const response = await fetch(`${app.url}/api/status`, { headers: { "x-afk-token": app.token } });
    const status = await response.json() as { rssBytes: number };
    expect(status.rssBytes).toBeGreaterThan(0);
  });

  it("supports older servers that do not report memory", async () => {
    const directory = await home();
    await writeFile(resolve(directory, ".afk/background/server.json"), JSON.stringify({ pid: process.pid, url: "http://127.0.0.1:4310", token: "test" }));
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ pid: process.pid })));
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    await backgroundStatus(directory);
    expect(log.mock.calls[0]?.[0]).toContain("Memory (RSS): unavailable (restart AFK after updating)");
  });

  it("reuses a running background instance and returns its URL, so afk start can just open it", async () => {
    const directory = await home();
    const store = new SettingsStore(directory);
    const app = await startFieldwork(store);
    cleanup.push(app.close);
    await writeFile(resolve(directory, ".afk/background/server.json"), JSON.stringify({ pid: process.pid, url: app.url, token: app.token }));
    vi.spyOn(console, "log").mockImplementation(() => {});

    await expect(startBackground(store)).resolves.toBe(app.url);
  });

  it("preserves a running background instance when another port is requested", async () => {
    const directory = await home();
    const store = new SettingsStore(directory);
    const app = await startFieldwork(store);
    cleanup.push(app.close);
    await writeFile(resolve(directory, ".afk/background/server.json"), JSON.stringify({ pid: process.pid, url: app.url, token: app.token }));
    const port = Number(new URL(app.url).port);
    await expect(startBackground(store, port === 4310 ? 4311 : 4310)).rejects.toThrow("Run afk stop");
    const response = await fetch(`${app.url}/api/status`, { headers: { "x-afk-token": app.token } });
    expect(response.ok).toBe(true);
  });

  it("prefers the stable default port and falls back only when it is taken", async () => {
    const directory = await home();
    const blocker = createServer();
    const blocked = await new Promise<boolean>(accept => { blocker.once("error", () => accept(false)); blocker.listen(DEFAULT_PORT, "127.0.0.1", () => accept(true)); });
    // Another test file can hold the default port and free it at any moment, so only a port this test holds proves the fallback.
    if (!blocked) return;
    cleanup.push(() => new Promise(accept => blocker.close(accept)));
    const fallback = await startFieldwork(new SettingsStore(directory));
    cleanup.push(fallback.close);
    expect(new URL(fallback.url).port).not.toBe(String(DEFAULT_PORT));
    await new Promise(accept => blocker.close(accept));
    cleanup.pop();
    const stable = await startFieldwork(new SettingsStore(directory));
    cleanup.push(stable.close);
    expect(new URL(stable.url).port).toBe(String(DEFAULT_PORT));
  });

  it("does not fall back when a requested port is occupied", async () => {
    const directory = await home();
    const app = await startFieldwork(new SettingsStore(directory));
    cleanup.push(app.close);
    const port = Number(new URL(app.url).port);
    await expect(startFieldwork(new SettingsStore(directory), port)).rejects.toThrow(`Port ${port} is already in use`);
  });

  it("refuses to stop an instance with an invalid token", async () => {
    const directory = await home();
    const app = await startFieldwork(new SettingsStore(directory));
    cleanup.push(app.close);
    await writeFile(resolve(directory, ".afk/background/server.json"), JSON.stringify({ pid: process.pid, url: app.url, token: "wrong" }));
    await expect(stopBackground(directory)).rejects.toThrow("Could not verify");
    await expect(restartBackground(directory)).rejects.toThrow("Could not verify");
    const response = await fetch(`${app.url}/api/status`, { headers: { "x-afk-token": app.token } });
    expect(response.ok).toBe(true);
  });
});
