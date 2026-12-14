// Detail data layer: option catalogues and the view registration.
// Fixtures come from test/helpers/detailFixtures.ts; see detail-data.test.ts for the contracts these suites pin.
import { describe, expect, test } from "bun:test";
import { labelsFromResponse } from "../../../src/web/features/detail/data/labelsFromResponse";
import { participantsFromResponse } from "../../../src/web/features/detail/data/participantsFromResponse";
import { views } from "../../../src/web/views/views";
import { detailFixtures } from "../../helpers/detailFixtures";
// Importing the feature is what registers the view.
import "../../../src/web/features/detail/index";

const { validParticipant, validLabel, NOT_A_RECORD } = detailFixtures;

// --- option catalogues -------------------------------------------------------

describe("participantsFromResponse", () => {
  test("accepts the roster the assignment control is built from", () => {
    const participants = participantsFromResponse({ data: [validParticipant(), { id: 12, name: "admin", kind: "human" }] });
    expect(participants).toEqual([
      { id: 11, name: "reviewer", kind: "agent" },
      { id: 12, name: "admin", kind: "human" },
    ]);
  });

  test("an empty roster is valid: nobody may be assignable yet", () => {
    expect(participantsFromResponse({ data: [] })).toEqual([]);
  });

  test("rejects a roster with a malformed or duplicated member", () => {
    // The options are keyed by id, so a duplicate would render two entries for
    // one participant and make the selected value ambiguous.
    expect(participantsFromResponse({ data: [validParticipant(), validParticipant()] })).toBeNull();
    expect(participantsFromResponse({ data: [{ id: 11, name: "reviewer", kind: "agent" }, { id: 11, name: "other", kind: "human" }] })).toBeNull();
    expect(participantsFromResponse({ data: [validParticipant(), { id: 0, name: "nobody", kind: "human" }] })).toBeNull();
    expect(participantsFromResponse({ data: [{ id: 11, name: "", kind: "bot" }] })).toBeNull();
    expect(participantsFromResponse({ data: [validParticipant(), null] })).toBeNull();
  });

  test("rejects an envelope that is not a data array", () => {
    for (const response of NOT_A_RECORD) expect(participantsFromResponse(response)).toBeNull();
    expect(participantsFromResponse({})).toBeNull();
    expect(participantsFromResponse({ data: {} })).toBeNull();
    // A paged list envelope is not a roster; reading `data` as the array would
    // accept a shape this route never returns.
    expect(participantsFromResponse({ data: { items: [validParticipant()] } })).toBeNull();
    expect(participantsFromResponse({ data: validParticipant() })).toBeNull();
  });
});

describe("labelsFromResponse", () => {
  test("accepts the label catalogue the suggestions are built from", () => {
    const labels = labelsFromResponse({ data: [validLabel(), { id: 9, name: "web", color: "#EF4444" }] });
    expect(labels).toEqual([
      { id: 3, name: "phase-e", color: "#3B82F6" },
      { id: 9, name: "web", color: "#EF4444" },
    ]);
  });

  test("rejects a catalogue whose entries are malformed, keeping name uniqueness", () => {
    // The suggestion buttons key by name and the add path deduplicates by name,
    // so a repeated name would offer one label twice. Ids need not be unique
    // here: the roster is the collection whose keys are ids.
    expect(labelsFromResponse({ data: [validLabel(), { id: 9, name: "phase-e", color: "#EF4444" }] })).toBeNull();
    expect(labelsFromResponse({ data: [validLabel(), { id: 9, name: "web" }] })).toBeNull();
    // `color` is passed through as the string the server sent; it is a CSS
    // token value here, not re-validated against the server's color regex.
    expect(labelsFromResponse({ data: [{ id: 3, name: "phase-e", color: "" }] })).toEqual([{ id: 3, name: "phase-e", color: "" }]);
    expect(labelsFromResponse({ data: [{ id: 3, name: "phase-e", color: 3 }] })).toBeNull();
    expect(labelsFromResponse({ data: [null] })).toBeNull();
  });

  test("rejects an envelope that is not a data array, though an empty one is valid", () => {
    for (const response of NOT_A_RECORD) expect(labelsFromResponse(response)).toBeNull();
    expect(labelsFromResponse({})).toBeNull();
    expect(labelsFromResponse({ data: validLabel() })).toBeNull();
    expect(labelsFromResponse({ data: { labels: [] } })).toBeNull();
    expect(labelsFromResponse({ data: [] })).toEqual([]);
  });
});

// --- view registration -------------------------------------------------------

describe("the detail view registration", () => {
  test("registers `detail` as a Preact component with the fixed route", () => {
    const entry = views["detail"];
    expect(entry).toBeDefined();
    // `kind: "component"` is what routes the view through the Preact host rather
    // than the legacy `mount` path; `component` is the renderer itself.
    expect(entry?.kind).toBe("component");
    expect(typeof (entry as { component?: unknown } | undefined)?.component).toBe("function");
    expect(entry?.title).toBe("Item");
    expect(entry?.href).toBe("#/item");
    // So the shell's hash router resolves `#/item` to this entry.
    expect(Object.values(views).some((candidate) => candidate.href === "#/item")).toBe(true);
  });

  test("registers no legacy mount, and stays out of the navigation", () => {
    const entry = views["detail"] as { mount?: unknown; hidden?: unknown } | undefined;
    // The migrated view is a component: a surviving `mount` would mean the
    // legacy `src/web/detail.js` module is still registering the route.
    expect(entry?.mount).toBeUndefined();
    // Detail remains reachable only through `#/item/:id`, never as a nav entry.
    expect(entry?.hidden).toBe(true);
  });
});
