import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

type ClickHandler = (event: { notification: { close: () => void; data: { url: string } }; waitUntil: (p: Promise<unknown>) => void }) => void;

/** Runs the real public/sw.js against a fake worker scope and returns what a tap on a notification does. */
async function tap(windows: Array<{ navigate: (url: string) => Promise<unknown>; focus: () => Promise<unknown> }>) {
  const handlers: Record<string, ClickHandler> = {};
  const openWindow = vi.fn(async () => null);
  const scope = {
    addEventListener: (name: string, handler: ClickHandler) => {
      handlers[name] = handler;
    },
    clients: { matchAll: async () => windows, openWindow },
    registration: {},
  };
  new Function("self", readFileSync("public/sw.js", "utf8"))(scope);
  let pending: Promise<unknown> = Promise.resolve();
  const onClick = handlers.notificationclick;
  if (!onClick) throw new Error("sw.js registered no notificationclick handler");
  onClick({
    notification: { close: () => {}, data: { url: "/matches/abc" } },
    waitUntil: (p) => {
      pending = p;
    },
  });
  await pending;
  return { openWindow };
}

describe("tapping a match notification", () => {
  it("opens the match in a page the worker controls, and brings it forward", async () => {
    const focus = vi.fn(async () => null);
    const navigate = vi.fn(async () => ({ focus }));
    const { openWindow } = await tap([{ navigate, focus: vi.fn() }]);
    expect(navigate).toHaveBeenCalledWith("/matches/abc");
    expect(focus).toHaveBeenCalled();
    expect(openWindow).not.toHaveBeenCalled();
  });

  it("opens a new window when the open page cannot be navigated (it rejects)", async () => {
    const navigate = vi.fn(async () => {
      throw new TypeError("not controlled");
    });
    const { openWindow } = await tap([{ navigate, focus: vi.fn(async () => null) }]);
    expect(openWindow).toHaveBeenCalledWith("/matches/abc");
  });

  it("opens a new window when navigate gives back nothing", async () => {
    const { openWindow } = await tap([{ navigate: async () => null, focus: vi.fn(async () => null) }]);
    expect(openWindow).toHaveBeenCalledWith("/matches/abc");
  });

  it("opens a new window when the app is not open at all", async () => {
    const { openWindow } = await tap([]);
    expect(openWindow).toHaveBeenCalledWith("/matches/abc");
  });
});
