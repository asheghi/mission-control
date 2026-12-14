// Diff rendering bounds. A collapsed history row must not compute an LCS at
// all, and an expanded one must stay bounded regardless of how large the stored
// description is.
export const DIFF_MAX_LINE_LENGTH = 400;
