export function points(value: string): string {
  return `${value} ${value === "1" ? "point" : "points"}`;
}
