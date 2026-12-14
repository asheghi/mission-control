import type { ParticipantKind } from "../../domain/types";

export interface ParticipantRow {
  readonly id: number;
  readonly name: string;
  readonly kind: ParticipantKind;
  readonly avatar_color: string;
  readonly created_at: string;
}
