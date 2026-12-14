import { BlobStoreError } from "../../storage/types";
import { ConflictError } from "../../domain/errors/ConflictError";
import { InternalError } from "../../domain/errors/InternalError";
import { PayloadTooLargeError } from "../../domain/errors/PayloadTooLargeError";
import { WorkboardError } from "../../domain/errors/WorkboardError";
import { causeChain } from "../attachment-support/causeChain";

export function mapBlobError(error: unknown, action: string): Error {
  for (const candidate of causeChain(error)) {
    if (candidate instanceof PayloadTooLargeError) return candidate;
    if (candidate instanceof WorkboardError) return candidate;
    if (candidate instanceof BlobStoreError && candidate.code === "ALREADY_EXISTS") {
      return new ConflictError("That file already exists in storage.");
    }
  }
  return new InternalError(`Failed to ${action}.`, { cause: error });
}
