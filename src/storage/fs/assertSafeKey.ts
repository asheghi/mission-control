import { BlobStoreError } from "../types";
import { SAFE_KEY } from "./SAFE_KEY";

export function assertSafeKey(key: string): void {
  if (!SAFE_KEY.test(key) || key.includes("..")) {
    throw new BlobStoreError("IO", `unsafe blob key: ${key}`);
  }
}
