export function errorMessage(caught: unknown): string | undefined {
  return caught instanceof Error && caught.message !== "" ? caught.message : undefined;
}
