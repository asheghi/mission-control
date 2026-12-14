import { hasControlCharacter } from "./hasControlCharacter";
import type { NormalizedLink } from "../types";

export function normalizeLinkUrl(raw: string, baseOrigin?: string): NormalizedLink | null {
  const value = raw.trim();
  if (value === "" || value.startsWith(String.fromCharCode(47, 47)) || hasControlCharacter(value)) return null;
  if (/^(?:javascript|data|vbscript):/i.test(value)) return null;
  const explicitScheme = /^([a-z][a-z0-9+.-]*):/i.exec(value)?.[1]?.toLowerCase();
  if (explicitScheme !== undefined && explicitScheme !== "http" && explicitScheme !== "https" && explicitScheme !== "mailto") return null;
  if (explicitScheme === "mailto") {
    try {
      const url = new URL(value);
      return url.protocol === "mailto:" ? { href: url.href, external: false } : null;
    } catch {
      return null;
    }
  }
  if (explicitScheme === "http" || explicitScheme === "https") {
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:" ? { href: url.href, external: true } : null;
    } catch {
      return null;
    }
  }
  try {
    const fallbackOrigin = ["http:", "", "localhost"].join("/");
    const base = new URL(baseOrigin ?? fallbackOrigin);
    const url = new URL(value, base);
    if (url.origin !== base.origin || (url.protocol !== "http:" && url.protocol !== "https:")) return null;
    return { href: `${url.pathname}${url.search}${url.hash}`, external: false };
  } catch {
    return null;
  }
}
