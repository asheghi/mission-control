import { ValidationError } from "../../../domain/errors/ValidationError";
import type { StoredItemLinkKind } from "../../../domain/types";
import { STORED_ITEM_LINK_KINDS } from "../../../domain/types/STORED_ITEM_LINK_KINDS";

export function requireKind(value: StoredItemLinkKind): StoredItemLinkKind {
  if (!(STORED_ITEM_LINK_KINDS as readonly string[]).includes(value)) {
    throw new ValidationError("Unsupported relationship kind.");
  }
  return value;
}
