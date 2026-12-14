import type { MarkdownBlock } from "../helpers";

/**
 * Split text into markdown-lite blocks: ATX headings, bullet and numbered
 * lists, block quotes, fenced code, and paragraphs. Inline syntax inside each
 * block is left for `tokenizeInline`. Nothing here produces HTML, so a body
 * can never inject markup — the view renders every block as text nodes.
 */
export function parseBlocks(text: string | null | undefined): readonly MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  const lines = (text ?? "").replace(/\r\n?/g, "\n").split("\n");
  const open: { paragraph: string[] | null; list: { ordered: boolean; items: string[] } | null; quote: string[] | null } = {
    paragraph: null, list: null, quote: null,
  };
  const flush = (): void => {
    if (open.paragraph !== null) blocks.push({ kind: "paragraph", lines: open.paragraph });
    if (open.list !== null) blocks.push({ kind: "list", ordered: open.list.ordered, items: open.list.items });
    if (open.quote !== null) blocks.push({ kind: "quote", lines: open.quote });
    open.paragraph = null;
    open.list = null;
    open.quote = null;
  };
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    const fence = FENCE_LINE.exec(line);
    if (fence !== null) {
      flush();
      const marker = fence[1] ?? "```";
      const body: string[] = [];
      index += 1;
      while (index < lines.length && !(lines[index] ?? "").trimStart().startsWith(marker)) {
        body.push(lines[index] ?? "");
        index += 1;
      }
      blocks.push({ kind: "code", text: body.join("\n") });
      continue;
    }
    if (line.trim() === "") { flush(); continue; }
    const heading = HEADING_LINE.exec(line);
    if (heading !== null) {
      flush();
      const level = Math.min(3, heading[1]?.length ?? 1) as 1 | 2 | 3;
      blocks.push({ kind: "heading", level, text: heading[2] ?? "" });
      continue;
    }
    const bullet = BULLET_LINE.exec(line);
    const ordered = bullet === null ? ORDERED_LINE.exec(line) : null;
    if (bullet !== null || ordered !== null) {
      const isOrdered = bullet === null;
      const content = (bullet ?? ordered)?.[1] ?? "";
      if (open.list !== null && open.list.ordered === isOrdered) {
        open.list.items.push(content);
      } else {
        flush();
        open.list = { ordered: isOrdered, items: [content] };
      }
      continue;
    }
    const quoted = QUOTE_LINE.exec(line);
    if (quoted !== null) {
      if (open.quote === null) { flush(); open.quote = []; }
      open.quote.push(quoted[1] ?? "");
      continue;
    }
    if (open.list !== null && /^\s+\S/.test(line)) {
      // An indented line continues the previous list item.
      const last = open.list.items.length - 1;
      open.list.items[last] = `${open.list.items[last] ?? ""} ${line.trim()}`;
      continue;
    }
    if (open.paragraph === null) { flush(); open.paragraph = []; }
    open.paragraph.push(line);
  }
  flush();
  return blocks;
}

const HEADING_LINE = /^(#{1,6})\s+(.+?)\s*#*\s*$/;

const BULLET_LINE = /^\s{0,3}[-*+]\s+(.*)$/;

const ORDERED_LINE = /^\s{0,3}\d{1,9}[.)]\s+(.*)$/;

const QUOTE_LINE = /^\s{0,3}>\s?(.*)$/;

const FENCE_LINE = /^\s{0,3}(```|~~~)/;
