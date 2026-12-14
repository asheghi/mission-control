import { useEffect, useRef, useState } from "preact/hooks";
import { listLabels } from "../api/listLabels";
import { setToken } from "../api/setToken";
import { isTerminalAuthError } from "../public-errors/isTerminalAuthError";
import { Icon } from "../ui/icons/Icon";
import { safeErrorMessage } from "./safe-error";
import { ThemeControl, type ThemeControlProps } from "./ThemeControl";
import { validCurrentHash } from "./validCurrentHash";

interface LoginProps extends ThemeControlProps {
  onSignedIn: (hash: string) => void;
}

export function Login({ onSignedIn, theme, onToggle }: LoginProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const requestGeneration = useRef(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (typeof window.matchMedia === "function" && window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus();
    return () => {
      requestGeneration.current += 1;
    };
  }, []);

  const submit = async (event: SubmitEvent): Promise<void> => {
    event.preventDefault();
    if (busy) return;
    const generation = ++requestGeneration.current;
    setBusy(true);
    setError("");
    const token = inputRef.current?.value.trim() ?? "";
    try {
      setToken(token);
      await listLabels();
      if (generation !== requestGeneration.current) return;
      const destination = validCurrentHash();
      if (location.hash !== destination) location.hash = destination;
      onSignedIn(destination);
    } catch (caught: unknown) {
      if (generation !== requestGeneration.current) return;
      setToken(null);
      setError(isTerminalAuthError(caught) ? "That token was not accepted." : `Sign-in failed: ${safeErrorMessage(caught)}`);
      // The failure is the first thing a keyboard user lands on, so the next
      // Tab press moves to the field that needs the corrected token.
      errorRef.current?.focus();
    } finally {
      if (generation === requestGeneration.current) setBusy(false);
    }
  };

  return (
    <div class="auth-shell">
      <div class="auth-header">
        <div class="auth-brand" aria-hidden="true">
          <span class="brand-mark"><span /><span /><span /></span>
          <span>MissionControl</span>
        </div>
        <ThemeControl theme={theme} onToggle={onToggle} />
      </div>
      <form class="ui-card login" onSubmit={(event) => void submit(event)}>
        <div class="login-heading">
          <span class="login-icon"><Icon name="layers" size={20} /></span>
          <h1>Sign in to MissionControl</h1>
          <p>Paste the access token issued for your participant.</p>
        </div>
        <div class="ui-field">
          <label class="ui-label" for="api-token">Access token</label>
          <input
            id="api-token"
            ref={inputRef}
            class="ui-input"
            type="password"
            name="api-token"
            placeholder="wb_…"
            autoComplete="off"
            spellcheck={false}
          />
          <p class="ui-field-hint">Need access? Ask an administrator for a participant token.</p>
        </div>
        <div ref={errorRef} class="error" role="alert" aria-live="assertive" tabIndex={-1}>{error}</div>
        <button class="ui-btn ui-btn-default ui-btn-size-default primary" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    </div>
  );
}
