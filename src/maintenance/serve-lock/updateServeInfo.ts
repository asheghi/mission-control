import { held } from "./held";
import { canonicalPath } from "./canonicalPath";
import { writeInfo } from "./writeInfo";

/** Publish the actual endpoint after binding (especially important for port 0). */
export function updateServeInfo(dataDir: string, endpoint: { hostname: string; port: number; appUrl: string }): void {
  const lock = held.get(canonicalPath(dataDir, "serve"));
  if (lock === undefined) throw new Error("cannot publish server info without holding the serve lock");
  lock.info = { ...lock.info, ...endpoint };
  writeInfo(lock);
}
