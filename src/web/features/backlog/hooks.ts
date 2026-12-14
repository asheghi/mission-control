/**
 * The three backlog endpoints this view drives, injected rather than imported
 * so the API client stays behind the single import the view already owns.
 */
export interface BacklogApi {
  readonly listBacklog: () => Promise<{ data: unknown }>;
  readonly createItem: (input: { title: string; type: string }) => Promise<{ data: unknown }>;
  readonly reorderItem: (
    id: number,
    input: { parentId: number | null; beforeId: number | null },
  ) => Promise<{ data: unknown }>;
}
