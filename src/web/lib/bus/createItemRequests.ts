import { channel } from "./channel";
import type { CreateItemDefaults } from "./createItemDefaults";

export const createItemRequests = channel<CreateItemDefaults>();
