import type { WorkboardService } from "../../app/workboard";

export interface ItemRouteDeps {
  readonly service: WorkboardService;
  readonly maxBodyBytes: number;
}
