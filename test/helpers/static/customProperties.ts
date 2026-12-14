/** The custom-property declarations of one rule body, in order. */
export function customProperties(body: string): Map<string, string> {
  const declarations = new Map<string, string>();
  let depth = 0;
  let start = 0;
  const flush = (end: number): void => {
    const declaration = body.slice(start, end);
    const colon = declaration.indexOf(":");
    const name = declaration.slice(0, colon).trim();
    if (colon > 0 && name.startsWith("--")) declarations.set(name, declaration.slice(colon + 1).trim());
  };
  for (let index = 0; index < body.length; index += 1) {
    const char = body[index]!;
    if (char === "(") depth += 1;
    else if (char === ")") depth -= 1;
    else if (char === ";" && depth === 0) {
      flush(index);
      start = index + 1;
    }
  }
  flush(body.length);
  return declarations;
}
