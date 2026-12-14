import { tokensOf } from "./tokensOf";

const DARK_MEDIA = "@media (prefers-color-scheme:dark)";

/** The three theme blocks of the token layer: light `:root`, OS-dark, and pinned dark. */
export function themeBlocks(css: string): { light: Map<string, string>; osDark: Map<string, string>; pinnedDark: Map<string, string> } {
  return {
    light: tokensOf(css, ":root"),
    osDark: tokensOf(css, ":root:not([data-theme=light])", DARK_MEDIA),
    pinnedDark: tokensOf(css, ":root[data-theme=dark]"),
  };
}
