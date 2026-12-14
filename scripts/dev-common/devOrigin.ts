/** Format raw or bracketed IPv6 hosts without accepting embedded ports. */
export function devOrigin(host: string, port: number): string {
  const bare = host.startsWith("[") && host.endsWith("]") ? host.slice(1, -1) : host;
  const authority = bare.includes(":") ? `[${bare}]` : bare;
  const url = new URL(`http://${authority}:${port}`);
  if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) throw new Error("invalid development host");
  return url.origin;
}
