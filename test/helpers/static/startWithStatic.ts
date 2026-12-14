import { STATIC_ASSETS } from "../../../src/web/static-assets";
import { startWithAssets } from "./startWithAssets";

export function startWithStatic(): { url: string; stop(): void } {
  return startWithAssets({ ...STATIC_ASSETS });
}
