import { cssRules } from "./cssRules";
import { customProperties } from "./customProperties";

/** Every custom property declared by the rules matching `selector` exactly, under the given at-rule. */
export function tokensOf(css: string, selector: string, atRule?: string): Map<string, string> {
  const tokens = new Map<string, string>();
  for (const rule of cssRules(css)) {
    if (rule.selector !== selector) continue;
    const inAtRule = atRule === undefined ? rule.atRules.length === 0 : rule.atRules.includes(atRule);
    if (!inAtRule) continue;
    for (const [name, value] of customProperties(rule.body)) tokens.set(name, value);
  }
  return tokens;
}
