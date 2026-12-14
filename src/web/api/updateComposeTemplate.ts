import { api } from "./api";
import type { ApiEnvelope } from "./types";

/** A string saves a field; null resets it to the built-in default. */
export const updateComposeTemplate = (patch: { instructions: string | null; bodyFormat: string | null }): Promise<ApiEnvelope> =>
  api("/api/compose/template", { method: "PUT", body: patch });
