import { channel } from "./channel";

/** Fired after the shell creates an item, so the active view can refresh at once. */
export const itemCreated = channel<number>();
