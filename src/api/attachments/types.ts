import type { WorkboardService } from "../../app/workboard";

export interface AttachmentRouteDeps {
  readonly service: WorkboardService;
}

export type ParsedRange =
  | { readonly kind: "bounded"; readonly start: number; readonly endInclusive: number }
  | { readonly kind: "suffix"; readonly length: number }
  | { readonly kind: "open"; readonly start: number };
