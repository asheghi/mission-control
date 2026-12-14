// Ambient declaration for CSS embedded as text; see `assets-html.d.ts`.

declare module "*.css" {
  const content: string;
  export default content;
}
