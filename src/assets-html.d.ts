// Ambient declaration for HTML embedded as text (single-binary friendly).
//
// Only the two asset kinds the source tree actually imports are declared (this
// one and `assets-css.d.ts`). The browser bundle reaches the server as the
// generated `web-assets` module rather than as a text import, so there is no
// declaration for a source JavaScript module here.

declare module "*.html" {
  const content: string;
  export default content;
}
