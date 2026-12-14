/** Whether a class name is the subject of at least one selector in the stylesheet. */
export function stylesheetHasClass(css: string, name: string): boolean {
  return new RegExp(`\\.${name.replace(/[-]/g, "\\-")}(?![\\w-])`).test(css);
}
