export function single(url: URL, key: string): string | undefined {
  return url.searchParams.get(key) ?? undefined;
}
