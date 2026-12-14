import type { DetailItem } from "../types";
import type { ChildProgress } from "../activity";

export function childProgress(children: readonly Pick<DetailItem, "status">[]): ChildProgress {
  const total = children.length;
  const done = children.filter((child) => child.status === "done").length;
  return { done, total, percent: total === 0 ? 0 : Math.floor((done / total) * 100) };
}
