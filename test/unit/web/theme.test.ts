import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { applyThemePreference } from "../../../src/web/theme/applyThemePreference";
import { initializeTheme } from "../../../src/web/theme/initializeTheme";
import { readThemePreference } from "../../../src/web/theme/readThemePreference";
import { resolvedTheme } from "../../../src/web/theme/resolvedTheme";
import { saveThemePreference } from "../../../src/web/theme/saveThemePreference";
import { systemTheme } from "../../../src/web/theme/systemTheme";
import { THEME_STORAGE_KEY } from "../../../src/web/theme/THEME_STORAGE_KEY";

interface StorageStub {
  readonly values: Map<string, string>;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface RootStub {
  readonly attributes: Map<string, string>;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
}

let storage: StorageStub;
let root: RootStub;
let systemDark = false;
let previousLocalStorage: unknown;
let previousDocument: unknown;
let previousWindow: unknown;

beforeEach(() => {
  storage = {
    values: new Map(),
    getItem: (key) => storage.values.get(key) ?? null,
    setItem: (key, value) => void storage.values.set(key, value),
    removeItem: (key) => void storage.values.delete(key),
  };
  root = {
    attributes: new Map(),
    setAttribute: (name, value) => void root.attributes.set(name, value),
    removeAttribute: (name) => void root.attributes.delete(name),
  };
  systemDark = false;
  previousLocalStorage = Reflect.get(globalThis, "localStorage");
  previousDocument = Reflect.get(globalThis, "document");
  previousWindow = Reflect.get(globalThis, "window");
  Reflect.set(globalThis, "localStorage", storage);
  Reflect.set(globalThis, "document", { documentElement: root });
  Reflect.set(globalThis, "window", {
    matchMedia: () => ({ matches: systemDark }),
  });
});

afterEach(() => {
  if (previousLocalStorage === undefined) Reflect.deleteProperty(globalThis, "localStorage");
  else Reflect.set(globalThis, "localStorage", previousLocalStorage);
  if (previousDocument === undefined) Reflect.deleteProperty(globalThis, "document");
  else Reflect.set(globalThis, "document", previousDocument);
  if (previousWindow === undefined) Reflect.deleteProperty(globalThis, "window");
  else Reflect.set(globalThis, "window", previousWindow);
});

describe("theme preference", () => {
  test("defaults to System and resolves against the operating-system preference", () => {
    systemDark = true;

    expect(readThemePreference()).toBe("system");
    expect(systemTheme()).toBe("dark");
    expect(resolvedTheme("system")).toBe("dark");
    expect(initializeTheme()).toBe("system");
    expect(root.attributes.has("data-theme")).toBe(false);
  });

  test("persists and applies an explicit Light choice", () => {
    systemDark = true;

    saveThemePreference("light");

    expect(storage.values.get(THEME_STORAGE_KEY)).toBe("light");
    expect(root.attributes.get("data-theme")).toBe("light");
    expect(resolvedTheme("light")).toBe("light");
  });

  test("persists and applies an explicit Dark choice even on a light system", () => {
    saveThemePreference("dark");

    expect(storage.values.get(THEME_STORAGE_KEY)).toBe("dark");
    expect(root.attributes.get("data-theme")).toBe("dark");
    expect(resolvedTheme("dark")).toBe("dark");
  });

  test("resetting to System removes the manual override and saved value", () => {
    saveThemePreference("dark");
    saveThemePreference("system");

    expect(storage.values.has(THEME_STORAGE_KEY)).toBe(false);
    expect(root.attributes.has("data-theme")).toBe(false);
  });

  test("invalid stored values fail closed to System", () => {
    storage.setItem(THEME_STORAGE_KEY, "midnight");

    expect(readThemePreference()).toBe("system");
    applyThemePreference("system");
    expect(root.attributes.has("data-theme")).toBe(false);
  });
});
