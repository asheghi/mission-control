export function subTaskCount(count: number): string {
  return `${count} ${count === 1 ? "sub-item" : "sub-items"}`;
}
