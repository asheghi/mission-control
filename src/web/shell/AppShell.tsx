import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { getToken } from "../api/getToken";
import { canonicalHash } from "../ui-state/canonicalHash";
import { liveIndicatorState } from "../ui-state/liveIndicatorState";
import { navigationState } from "../ui-state/navigationState";
import { resolveHashRoute } from "../ui-state/resolveHashRoute";
import { views } from "../views/views";
import { useLiveFeed } from "./hooks/useLiveFeed";
import { useThemeState } from "./hooks/useThemeState";
import { Login } from "./Login";
import { SignedInLayout } from "./SignedInLayout";
import type { ViewRoute } from "./types";
import { ViewHost } from "./ViewHost";

export function AppShell() {
  const [signedIn, setSignedIn] = useState(() => Boolean(getToken()));
  const [hash, setHash] = useState(() => location.hash || "#/backlog");
  const { activeTheme, toggleTheme } = useThemeState();
  const { liveRefresh, connected, refreshGeneration, refreshView, authenticationFailed } = useLiveFeed(signedIn, setSignedIn);

  useEffect(() => {
    const routeChanged = () => {
      setHash(location.hash || "#/backlog");
    };
    const focusLeft = () => liveRefresh.handleBlur();
    window.addEventListener("hashchange", routeChanged);
    window.addEventListener("workboard:authentication-failed", authenticationFailed);
    document.addEventListener("focusout", focusLeft, true);
    return () => {
      window.removeEventListener("hashchange", routeChanged);
      window.removeEventListener("workboard:authentication-failed", authenticationFailed);
      document.removeEventListener("focusout", focusLeft, true);
    };
  }, [authenticationFailed, liveRefresh]);

  const route = useMemo(() => resolveHashRoute(views, hash) as ViewRoute, [hash]);

  // The URL must name the view that is actually rendered. A bare URL or an
  // unrecognised hash still falls back to the default view, but leaving the
  // address bar untouched made the page and the URL disagree — and left no
  // navigation entry marked current. `replaceState` keeps this out of the
  // history stack: the user did not navigate anywhere.
  useEffect(() => {
    if (!signedIn) return;
    const canonical = canonicalHash(views, location.hash);
    if (canonical === location.hash) return;
    history.replaceState(history.state ?? null, "", canonical);
    setHash(canonical);
  }, [signedIn, hash]);
  const navEntries = useMemo(
    () => Object.entries(views)
      .filter(([, entry]) => !entry.hidden)
      .map(([name, entry]) => ({ ...entry, name })),
    [],
  );
  // An item page belongs to whichever section the user opened it from, so the
  // sidebar keeps that section highlighted instead of always pointing at Board.
  const sectionRef = useRef("backlog");
  const sectionMatch = /^#\/([a-z]+)/.exec(hash);
  const section = sectionMatch?.[1];
  if (section && section !== "item" && navEntries.some((entry) => entry.name === section)) sectionRef.current = section;
  const nav = navigationState(navEntries, hash, sectionRef.current);
  const live = liveIndicatorState(connected);

  if (!signedIn) {
    return (
      <main class="content">
        <Login
          theme={activeTheme}
          onToggle={toggleTheme}
          onSignedIn={(destination) => {
            setHash(destination);
            setSignedIn(true);
          }}
        />
      </main>
    );
  }

  return (
    <SignedInLayout
      hash={hash}
      navEntries={navEntries}
      active={nav.active}
      live={live}
      theme={activeTheme}
      onToggleTheme={toggleTheme}
      onSignOut={authenticationFailed}
      onRefresh={refreshView}
    >
      <ViewHost
        key={hash}
        view={route.view}
        params={route.params}
        refreshGeneration={refreshGeneration}
        onAuthenticationFailure={authenticationFailed}
      />
    </SignedInLayout>
  );
}
