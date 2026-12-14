export interface CssRule {
  /** Enclosing at-rule preludes, outermost first (e.g. `@media (prefers-color-scheme:dark)`). */
  readonly atRules: readonly string[];
  readonly selector: string;
  readonly body: string;
}

/**
 * The leaf style rules of a (minified) stylesheet. A small brace walker is
 * enough here: the bundle is machine-generated, and quoted strings are skipped
 * so a `content:"{"` cannot unbalance it.
 */
export function cssRules(css: string): CssRule[] {
  const rules: CssRule[] = [];
  const stack: string[] = [];
  let start = 0;
  let quote: string | null = null;
  for (let index = 0; index < css.length; index += 1) {
    const char = css[index]!;
    if (quote !== null) {
      if (char === "\\") index += 1;
      else if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
    } else if (char === "{") {
      stack.push(css.slice(start, index).trim());
      start = index + 1;
    } else if (char === "}") {
      const prelude = stack.pop() ?? "";
      const body = css.slice(start, index);
      if (!prelude.startsWith("@") && !body.includes("{")) {
        rules.push({ atRules: stack.filter((entry) => entry.startsWith("@")), selector: prelude, body });
      }
      start = index + 1;
    } else if (char === ";" && stack.length === 0) {
      start = index + 1;
    }
  }
  return rules;
}
