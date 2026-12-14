/**
 * Next tab index for a horizontal tablist: arrows wrap, Home/End jump.
 * Returns null for keys the pattern does not handle (so the host can ignore
 * them without preventDefault).
 */
export function tabIndexForKey(key: string, currentIndex: number, tabCount: number): number | null {
  if (!Number.isInteger(tabCount) || tabCount <= 0) return null;
  const index = Number.isInteger(currentIndex) ? Math.min(Math.max(currentIndex, 0), tabCount - 1) : 0;
  switch (key) {
    case "ArrowRight":
      return (index + 1) % tabCount;
    case "ArrowLeft":
      return (index - 1 + tabCount) % tabCount;
    case "Home":
      return 0;
    case "End":
      return tabCount - 1;
    default:
      return null;
  }
}
