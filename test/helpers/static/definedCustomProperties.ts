import { cssRules } from "./cssRules";
import { customProperties } from "./customProperties";

/** Every `--name` the stylesheet declares, in any rule. */
export function definedCustomProperties(css: string): Set<string> {
  const defined = new Set<string>();
  for (const rule of cssRules(css)) {
    for (const name of customProperties(rule.body).keys()) defined.add(name);
  }
  return defined;
}
