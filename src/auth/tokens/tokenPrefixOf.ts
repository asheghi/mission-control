import { TOKEN_PREFIX_LENGTH } from "./TOKEN_PREFIX_LENGTH";

export function tokenPrefixOf(secret: string): string {
  return secret.slice(0, TOKEN_PREFIX_LENGTH);
}
