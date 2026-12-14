import { getParticipantById } from "../../db/repositories/participants/getParticipantById";
import { listSettings } from "../../db/repositories/settings/listSettings";
import { COMPOSE_TEMPLATE_SETTING_KEYS } from "../../domain/compose-template/COMPOSE_TEMPLATE_SETTING_KEYS";
import { DEFAULT_COMPOSE_TEMPLATE } from "../../domain/compose-template/DEFAULT_COMPOSE_TEMPLATE";
import type { ComposeTemplateDto, ServiceContext } from "./types";

/** The board's compose template: stored overrides over the built-in default. */
export function getComposeTemplate(ctx: ServiceContext): ComposeTemplateDto {
  const keys = COMPOSE_TEMPLATE_SETTING_KEYS;
  const rows = new Map(listSettings(ctx.db, [keys.instructions, keys.bodyFormat]).map((row) => [row.key, row]));
  const instructions = rows.get(keys.instructions);
  const bodyFormat = rows.get(keys.bodyFormat);
  const latest = [instructions, bodyFormat]
    .filter((row) => row !== undefined)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
  const editorId = latest?.updated_by ?? null;
  const editor = editorId !== null ? getParticipantById(ctx.db, editorId) : null;
  return {
    instructions: instructions?.value ?? DEFAULT_COMPOSE_TEMPLATE.instructions,
    bodyFormat: bodyFormat?.value ?? DEFAULT_COMPOSE_TEMPLATE.bodyFormat,
    defaults: DEFAULT_COMPOSE_TEMPLATE,
    customized: { instructions: instructions !== undefined, bodyFormat: bodyFormat !== undefined },
    updatedAt: latest?.updated_at ?? null,
    updatedBy: editor !== null ? { id: editor.id, name: editor.name } : null,
  };
}
