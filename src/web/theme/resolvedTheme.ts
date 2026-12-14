import { systemTheme } from "./systemTheme";
import type { ResolvedTheme, ThemePreference } from "./themeTypes";

export function resolvedTheme(preference: ThemePreference): ResolvedTheme {
  return preference === "system" ? systemTheme() : preference;
}
