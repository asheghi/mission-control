import type { ComponentChildren } from "preact";

export interface FacetOption {
  readonly value: string;
  readonly label: string;
  readonly icon?: ComponentChildren;
  readonly keywords?: string;
  readonly group?: string;
}
