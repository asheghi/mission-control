import type { ComposeTemplateField } from "./types";

/** Where each template field is stored in `board_settings`. */
export const COMPOSE_TEMPLATE_SETTING_KEYS: Readonly<Record<ComposeTemplateField, string>> = {
  instructions: "compose.instructions",
  bodyFormat: "compose.bodyFormat",
};
