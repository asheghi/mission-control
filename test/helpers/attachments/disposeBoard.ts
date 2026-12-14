import { rmSync } from "node:fs";
import type { BoardFixture } from "./makeBoard";

export function disposeBoard(fixture: BoardFixture): void {
  fixture.db.close();
  rmSync(fixture.dir, { recursive: true, force: true });
}
