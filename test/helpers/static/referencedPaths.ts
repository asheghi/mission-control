/**
 * Every `href`/`src` in the entry document, in order. Inline `data:` favicons
 * are included here so the caller can assert they are the only non-path
 * reference; they are inline documents, not network fetches.
 */
export function referencedPaths(html: string): string[] {
  const paths: string[] = [];
  for (const match of html.matchAll(/(?:href|src)="([^"]*)"/g)) {
    const value = match[1]!;
    if (value !== "") paths.push(value);
  }
  return paths;
}
