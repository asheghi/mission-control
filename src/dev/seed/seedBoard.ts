import type { Database } from "bun:sqlite";
import { ConflictError } from "../../domain/errors/ConflictError";
import { InternalError } from "../../domain/errors/InternalError";
import type { Actor, Priority, WorkItemType, WorkStatus } from "../../domain/types";
import { WorkboardService } from "../../app/workboard";
import { LOCAL_ACTOR_BOOTSTRAP } from "../../app/LOCAL_ACTOR_BOOTSTRAP";
import { SEED_DATASET } from "../seed-data/SEED_DATASET";
import type { SeedDataset, SeedItem, SeedRelationship } from "../seed-data";
import type { SeedOptions, SeedSummary } from "../seed";
import { countItems } from "./countItems";
import { clearWorkItems } from "./clearWorkItems";

/**
 * Seed `db` with the development dataset.
 *
 * Throws a `ConflictError` when the board already holds items and `reset` was
 * not requested — the caller decides whether to pass it.
 */
export function seedBoard(db: Database, options: SeedOptions = {}): SeedSummary {
  const dataset = options.dataset ?? SEED_DATASET;
  const reset = options.reset ?? false;
  const service = new WorkboardService(db);

  const existing = countItems(db);
  if (existing > 0 && !reset) {
    throw new ConflictError(
      `This board already has ${existing} work item(s). Re-run with --reset to replace them, or --dir to point at an empty data directory.`,
    );
  }
  if (existing > 0) clearWorkItems(db);

  const participants = ensureParticipants(service, dataset.participants);
  const labels = ensureLabels(service, dataset.labels);
  // `items.created_by` is a foreign key, so every seeded item needs a real
  // participant. The default is the first human the dataset declares (a
  // pre-existing `admin` or `dev` participant wins, so a board that already has
  // an owner does not start attributing demo work to a stranger); agents are
  // the fallback because they can create work too.
  const defaultCreator = defaultCreatorFor(dataset, participants.map, service);
  const itemIds: Record<string, number> = {};
  let items = 0;
  let comments = 0;

  for (const item of dataset.items) {
    const created = createSeedItem(service, item, null, itemIds, participants.map, defaultCreator);
    items += created.items;
    comments += created.comments;
  }

  let relationships = 0;
  for (const relationship of dataset.relationships) {
    createSeedRelationship(service, relationship, itemIds, defaultCreator);
    relationships += 1;
  }

  return {
    reset: reset && existing > 0,
    participants: participants.created,
    labels: labels.created,
    items,
    comments,
    relationships,
    totalItems: countItems(db),
    itemIds,
  };
}

interface CreatedItem {
  readonly items: number;
  readonly comments: number;
}

function createSeedItem(
  service: WorkboardService,
  item: SeedItem,
  parentId: number | null,
  itemIds: Record<string, number>,
  participants: ReadonlyMap<string, number>,
  actor: Actor,
): CreatedItem {
  if (itemIds[item.key] !== undefined) {
    throw new Error(`Duplicate seed key: ${item.key}`);
  }
  // A nested item is a task unless the dataset says otherwise; a top-level item
  // is a user story, which is what the UI's quick add creates there.
  const type: WorkItemType = item.type ?? (parentId === null ? "user_story" : "task");
  const status: WorkStatus = item.status ?? "todo";
  const priority: Priority = item.priority ?? 2;
  const assigneeId = item.assignee === undefined ? null : requireParticipant(participants, item.assignee);
  const creator: Actor = item.creator === undefined
    ? actor
    : { ...actor, participantId: requireParticipant(participants, item.creator) };

  const detail = service.createItem(creator, {
    title: item.title,
    ...(item.body === undefined ? {} : { body: item.body }),
    type,
    priority,
    assigneeId,
    ...(parentId === null ? {} : { parentId }),
    ...(item.labels === undefined ? {} : { labels: [...item.labels] }),
  });
  itemIds[item.key] = detail.item.id;
  if (status !== "todo") service.updateItem(creator, detail.item.id, { status });

  let comments = 0;
  for (const comment of item.comments ?? []) {
    service.addComment(
      { ...actor, participantId: requireParticipant(participants, comment.author) },
      detail.item.id,
      { body: comment.body },
    );
    comments += 1;
  }

  let children = 0;
  let childComments = 0;
  for (const child of item.children ?? []) {
    const result = createSeedItem(service, child, detail.item.id, itemIds, participants, actor);
    children += result.items;
    childComments += result.comments;
  }
  return { items: 1 + children, comments: comments + childComments };
}

function defaultCreatorFor(
  dataset: SeedDataset,
  participants: ReadonlyMap<string, number>,
  service: WorkboardService,
): Actor {
  const existing = service.listParticipants(LOCAL_ACTOR_BOOTSTRAP);
  const firstHuman = existing.find((participant) => participant.kind === "human");
  if (firstHuman !== undefined) return { participantId: firstHuman.id, name: firstHuman.name, kind: firstHuman.kind };
  const datasetHuman = dataset.participants.find((participant) => participant.kind === "human")
    ?? dataset.participants[0];
  if (datasetHuman !== undefined) {
    return {
      participantId: requireParticipant(participants, datasetHuman.name),
      name: datasetHuman.name,
      kind: datasetHuman.kind,
    };
  }
  const anyExisting = existing[0];
  if (anyExisting !== undefined) {
    return { participantId: anyExisting.id, name: anyExisting.name, kind: anyExisting.kind };
  }
  throw new InternalError("A seed needs at least one participant to attribute created items to.");
}

function createSeedRelationship(
  service: WorkboardService,
  relationship: SeedRelationship,
  itemIds: Readonly<Record<string, number>>,
  actor: Actor,
): void {
  const from = itemIds[relationship.from];
  const to = itemIds[relationship.to];
  if (from === undefined || to === undefined) {
    throw new Error(`Seed relationship ${relationship.from} → ${relationship.to} names an unknown key`);
  }
  service.createRelationship(actor, from, { name: relationship.name, itemId: to });
}

function ensureParticipants(
  service: WorkboardService,
  desired: SeedDataset["participants"],
): { readonly map: Map<string, number>; readonly created: number } {
  const map = new Map(
    service.listParticipants(LOCAL_ACTOR_BOOTSTRAP).map((participant) => [participant.name.toLowerCase(), participant.id]),
  );
  let created = 0;
  for (const participant of desired) {
    const key = participant.name.toLowerCase();
    if (map.has(key)) continue;
    const row = service.createParticipant(LOCAL_ACTOR_BOOTSTRAP, {
      name: participant.name,
      kind: participant.kind,
      avatarColor: participant.avatarColor,
    });
    map.set(key, row.id);
    created += 1;
  }
  return { map, created };
}

function ensureLabels(
  service: WorkboardService,
  desired: SeedDataset["labels"],
): { readonly created: number } {
  const known = new Set(service.listLabels(LOCAL_ACTOR_BOOTSTRAP).map((label) => label.name.toLowerCase()));
  let created = 0;
  for (const label of desired) {
    const key = label.name.toLowerCase();
    if (known.has(key)) continue;
    service.createLabel(LOCAL_ACTOR_BOOTSTRAP, { name: label.name, color: label.color });
    known.add(key);
    created += 1;
  }
  return { created };
}

function requireParticipant(map: ReadonlyMap<string, number>, name: string): number {
  const id = map.get(name.toLowerCase());
  if (id === undefined) throw new Error(`Seed data references unknown participant: ${name}`);
  return id;
}
