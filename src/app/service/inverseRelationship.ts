import type { ItemRelationshipName } from "../../domain/types";

export function inverseRelationship(name: ItemRelationshipName): ItemRelationshipName {
  switch (name) {
    case "parent": return "child";
    case "child": return "parent";
    case "predecessor": return "successor";
    case "successor": return "predecessor";
    case "duplicate": return "duplicate_of";
    case "duplicate_of": return "duplicate";
    case "related": return "related";
  }
}
