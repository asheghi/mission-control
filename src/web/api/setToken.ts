import { TOKEN_KEY } from "./TOKEN_KEY";

export function setToken(token: string | null | undefined): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else {
    localStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
  }
}
