import type { BodyTab } from "../types";

export function readBodyTab(id: number | null): BodyTab {
  if (id === null) return "preview";
  try {
    return sessionStorage.getItem(`wb-body-tab-${id}`) === "edit" ? "edit" : "preview";
  } catch {
    return "preview";
  }
}
