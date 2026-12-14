import { readFileSync } from "node:fs";
import { join } from "node:path";
import { e2ePaths } from "./e2ePaths";

/** Base64 of a real encoder-produced image, for pastes and picks. */
export const fixturePngBase64 = readFileSync(join(e2ePaths.repoRoot, "test", "fixtures", "media", "probe.png")).toString("base64");
