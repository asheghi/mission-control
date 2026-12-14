/** The editable parts of the "Compose with AI" prompt. */
export interface ComposeTemplate {
  /** Planning guidance: role, item types, nesting, titles, priorities. */
  readonly instructions: string;
  /** Markdown shape each drafted item's description should follow. */
  readonly bodyFormat: string;
}

export type ComposeTemplateField = keyof ComposeTemplate;
