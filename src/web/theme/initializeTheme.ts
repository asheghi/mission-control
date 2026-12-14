import { applyThemePreference } from "./applyThemePreference";
import { readThemePreference } from "./readThemePreference";
import type { ThemePreference } from "./themeTypes";

/** Apply the stored preference before the application renders to avoid a flash. */
export function initializeTheme(): ThemePreference {
  const preference = readThemePreference();
  applyThemePreference(preference);
  return preference;
}
