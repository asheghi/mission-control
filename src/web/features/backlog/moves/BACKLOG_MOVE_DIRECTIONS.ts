/**
 * The four directions a row can move, whether or not this row can take them.
 *
 * Every row renders all four controls so the move column is the same shape
 * everywhere and a keyboard user always finds the same number of tab stops. An
 * unavailable direction is `aria-disabled` rather than absent, and this is what
 * tells it why — an omitted button cannot explain itself.
 */
export const BACKLOG_MOVE_DIRECTIONS = ["up", "down", "indent", "outdent"] as const;
