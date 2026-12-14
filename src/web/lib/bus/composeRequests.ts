import { channel } from "./channel";

/** Opens the "Compose with AI" dialog, optionally under an existing item. */
export const composeRequests = channel<{ readonly parentId?: number }>();
