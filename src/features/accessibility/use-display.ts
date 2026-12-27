"use client";

import { useSyncExternalStore } from "react";
import { DISPLAY_STORAGE_KEY } from "@/config/accessibility";
import { applyDisplay, DEFAULT_DISPLAY, parseDisplay, serializeDisplay, type DisplayOptions } from "./display";

const listeners = new Set<() => void>();
let current: DisplayOptions | undefined;

function read(): DisplayOptions {
  if (current) return current;
  let saved: string | null = null;
  try {
    saved = window.localStorage.getItem(DISPLAY_STORAGE_KEY);
  } catch {
    // Storage blocked: the options still work, until the page is reloaded.
  }
  current = parseDisplay(saved);
  return current;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function saveDisplay(options: DisplayOptions) {
  current = options;
  applyDisplay(document.documentElement, options);
  try {
    window.localStorage.setItem(DISPLAY_STORAGE_KEY, serializeDisplay(options));
  } catch {
    // As above.
  }
  listeners.forEach((listener) => listener());
}

export const useDisplay = (): DisplayOptions => useSyncExternalStore(subscribe, read, () => DEFAULT_DISPLAY);
