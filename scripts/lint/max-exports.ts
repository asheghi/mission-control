import type { Rule } from "eslint";

/**
 * `local/max-exports`: a module exposes at most `max` runtime exports (default 1).
 *
 * Type-only exports (`export type`, `export interface`, `export { type X }`) are
 * free: a component and its props type belong together. Re-exports count, so a
 * barrel file is no loophole. One runtime export per file keeps modules small,
 * names discoverable from the file tree, and refactors local.
 */
const maxExports: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: { description: "Limit a module to a fixed number of runtime exports." },
    schema: [{ type: "object", properties: { max: { type: "integer", minimum: 1 } }, additionalProperties: false }],
    messages: {
      tooMany: "Module has {{count}} runtime exports ({{names}}); at most {{max}} allowed. Split it into one file per export.",
    },
  },
  create(context) {
    const option = context.options[0] as { max?: number } | undefined;
    const max = option?.max ?? 1;
    const names: string[] = [];
    let first: Rule.Node | undefined;
    const record = (name: string, node: Rule.Node) => {
      names.push(name);
      first ??= node;
    };
    return {
      ExportDefaultDeclaration(node) {
        record("default", node);
      },
      ExportAllDeclaration(node) {
        if ((node as { exportKind?: string }).exportKind === "type") return;
        record(node.exported ? String((node.exported as { name?: string }).name) : `* from ${String(node.source.value)}`, node);
      },
      ExportNamedDeclaration(node) {
        if ((node as { exportKind?: string }).exportKind === "type") return;
        const declaration = node.declaration as { type: string; declare?: boolean; id?: { name: string }; declarations?: { id: { type: string; name?: string } }[] } | null;
        if (declaration) {
          if (declaration.type === "TSTypeAliasDeclaration" || declaration.type === "TSInterfaceDeclaration" || declaration.declare) return;
          if (declaration.declarations) {
            for (const item of declaration.declarations) record(item.id.name ?? "<pattern>", node);
          } else {
            record(declaration.id?.name ?? "<anonymous>", node);
          }
          return;
        }
        for (const specifier of node.specifiers) {
          if ((specifier as { exportKind?: string }).exportKind === "type") continue;
          const exported = specifier.exported as { name?: string; value?: string };
          record(exported.name ?? String(exported.value), node);
        }
      },
      "Program:exit"() {
        if (names.length <= max || !first) return;
        context.report({ node: first, messageId: "tooMany", data: { count: String(names.length), names: names.join(", "), max: String(max) } });
      },
    };
  },
};

export default maxExports;
