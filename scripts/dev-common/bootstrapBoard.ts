import type { Options } from "../dev-common";
import { workboard } from "./workboard";

/**
 * Idempotent board bootstrap: apply migrations, ensure the participant exists,
 * optionally seed development data, and mint a fresh `dev-bootstrap` token.
 * Running it again reuses what is already there instead of piling up
 * participants and tokens; each call still issues a new token without revoking
 * older ones. Returns the plaintext token for the printed login URL.
 */
export async function bootstrapBoard(options: Options): Promise<string> {
  const dataArgs = ["--data", options.dataDir];

  // 1. Initialize (idempotent: applies pending migrations, seeds nothing else).
  await workboard([...dataArgs, "init"]);

  // 2. Ensure the participant exists. `participant add` fails on a duplicate, so
  //    presence is checked first rather than treating the conflict as fatal.
  //    `participant --json` prints a bare array of DTOs.
  const roster = await workboard([...dataArgs, "--json", "participant"]);
  const parsedRoster = JSON.parse(roster) as Array<{ name: string }> | { participants?: Array<{ name: string }> };
  const entries = Array.isArray(parsedRoster) ? parsedRoster : parsedRoster.participants ?? [];
  const known = new Set(entries.map((entry) => entry.name.toLowerCase()));
  if (!known.has(options.participant.toLowerCase())) {
    await workboard([...dataArgs, "participant", "add", "--name", options.participant, "--kind", "human"]);
  }

  // 3. Explicit opt-in replaces the work-item graph only.
  //    Participants, labels and existing tokens survive --reset.
  if (options.seed) {
    const seeded = await workboard([...dataArgs, "seed", "--reset"]);
    console.log(seeded.trim());
    console.log("");
  }

  // 4. Issue a token for that participant.
  const issued = await workboard([
    ...dataArgs,
    "--json",
    "token",
    "create",
    "--participant",
    options.participant,
    "--name",
    "dev-bootstrap",
  ]);
  const token = (JSON.parse(issued) as { token?: string }).token;
  if (token === undefined || token === "") {
    throw new Error("token create did not return a token");
  }
  return token;
}
