import type { BlobRange, BlobStore } from "../../storage/types";
import { InternalError } from "../../domain/errors/InternalError";
import { mapBlobError } from "./mapBlobError";

export async function openBlob(blobs: BlobStore, storageKey: string, range?: BlobRange) {
  try {
    const opened = await blobs.open(storageKey, range);
    if (opened === null) throw new InternalError("The stored file for this attachment is missing.");
    return opened;
  } catch (error) {
    throw mapBlobError(error, "read the attachment");
  }
}
