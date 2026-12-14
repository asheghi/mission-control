export interface StatusTypeCountRow {
  readonly status: string;
  readonly work_item_type: string;
  readonly count: number;
  readonly points: number | null;
}

export interface AssigneeLoadRow {
  readonly assignee_id: number | null;
  readonly name: string | null;
  readonly kind: "human" | "agent" | null;
  readonly todo: number;
  readonly doing: number;
  readonly blocked: number;
  readonly points: number | null;
}

export interface ActivityRow {
  readonly id: number;
  readonly item_id: number;
  readonly item_title: string;
  readonly actor_id: number;
  readonly actor_name: string;
  readonly field: string;
  readonly old_value: string | null;
  readonly new_value: string | null;
  readonly created_at: string;
}
