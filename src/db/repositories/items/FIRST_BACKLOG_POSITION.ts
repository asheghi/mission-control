/**
 * Backlog positions are nonnegative. New siblings are appended at the position
 * one past the current maximum, so a compacted sibling gap never leaves the
 * NEW position equal to the OLD one it replaced.
 */
export const FIRST_BACKLOG_POSITION = 0;
