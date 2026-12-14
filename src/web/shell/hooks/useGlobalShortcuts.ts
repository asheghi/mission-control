import { useEffect } from "preact/hooks";
import { openCommandPalette } from "../../lib/bus/openCommandPalette";
import { openCompose } from "../../lib/bus/openCompose";
import { openCreateItem } from "../../lib/bus/openCreateItem";
import { isTypingTarget } from "../isTypingTarget";

// Global keyboard shortcuts. Single keys are ignored while typing; the
// palette chord works everywhere. "g" opens a 1.2 s window for a second key.
export function useGlobalShortcuts(onShowShortcuts: () => void): void {
  useEffect(() => {
    let pendingG = 0;
    const goto: Record<string, string> = { b: "#/backlog", k: "#/board", l: "#/list", m: "#/mine", i: "#/insights" };
    const onKeyDown = (event: KeyboardEvent): void => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openCommandPalette();
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
      if (isTypingTarget(event.target) || document.querySelector("dialog[open], .ui-popover:popover-open") !== null) return;
      const key = event.key.toLowerCase();
      if (pendingG > Date.now()) {
        pendingG = 0;
        const target = goto[key];
        if (target !== undefined) { event.preventDefault(); location.hash = target; }
        return;
      }
      if (key === "g") { pendingG = Date.now() + 1200; return; }
      if (key === "c") { event.preventDefault(); openCreateItem(); return; }
      if (key === "a") { event.preventDefault(); openCompose(); return; }
      if (key === "/") { event.preventDefault(); openCommandPalette(); return; }
      if (event.key === "?") { event.preventDefault(); onShowShortcuts(); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => { document.removeEventListener("keydown", onKeyDown); };
  }, [onShowShortcuts]);
}
