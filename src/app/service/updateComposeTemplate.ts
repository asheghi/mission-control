import { writeTransaction } from "../../db/database/writeTransaction";
import { deleteSetting } from "../../db/repositories/settings/deleteSetting";
import { putSetting } from "../../db/repositories/settings/putSetting";
import { COMPOSE_TEMPLATE_SETTING_KEYS } from "../../domain/compose-template/COMPOSE_TEMPLATE_SETTING_KEYS";
import { composeTemplatePatchSchema } from "../../domain/compose-template/composeTemplatePatchSchema";
import type { ComposeTemplateField } from "../../domain/compose-template/types";
import type { Actor } from "../../domain/types";
import { parseInput } from "../../domain/validation/parseInput";
import { getComposeTemplate } from "./getComposeTemplate";
import type { ComposeTemplateDto, ServiceContext } from "./types";

/** Saves or resets template fields for the whole board; returns the result. */
export function updateComposeTemplate(ctx: ServiceContext, actor: Actor, input: unknown): ComposeTemplateDto {
  const patch = parseInput(composeTemplatePatchSchema, input);
  const now = ctx.clock.now();
  writeTransaction(ctx.db, () => {
    for (const field of ["instructions", "bodyFormat"] as const satisfies readonly ComposeTemplateField[]) {
      const value = patch[field];
      const key = COMPOSE_TEMPLATE_SETTING_KEYS[field];
      if (value === null) deleteSetting(ctx.db, key);
      else if (value !== undefined) putSetting(ctx.db, { key, value, updatedAt: now, updatedBy: actor.participantId });
    }
  });
  return getComposeTemplate(ctx);
}
