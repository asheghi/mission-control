export interface SavedView {
  readonly name: string;
  /** The list hash's query part, as `encodeListFiltersHash` writes it (`status=todo&sort=due`). */
  readonly query: string;
}
