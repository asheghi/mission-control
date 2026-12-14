import { sep } from "node:path";

export function relPosix(path: string): string {
  return path.split(sep).join("/");
}
