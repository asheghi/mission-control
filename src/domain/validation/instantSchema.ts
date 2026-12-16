import { z } from "zod";

/** An ISO-8601 instant with an offset (`2026-12-01T00:00:00.000Z`), as stored in created_at/updated_at. */
export const instantSchema = z.iso.datetime({ offset: true }).transform((value) => new Date(value).toISOString());
