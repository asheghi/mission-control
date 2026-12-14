import type { InlineToken } from "../types";
import { attachmentIdFromUrl } from "./attachmentIdFromUrl";
import { normalizeLinkUrl } from "./normalizeLinkUrl";

export function tokenizeInline(text: string, baseOrigin?: string): readonly InlineToken[] {
  const tokens: InlineToken[] = [];
  let index = 0;
  for (const match of text.matchAll(INLINE_PATTERN)) {
    const start = match.index;
    const raw = match[0];
    if (start > index) tokens.push({ kind: "text", text: text.slice(index, start) });
    if (raw.startsWith("**")) tokens.push({ kind: "strong", text: raw.slice(2, -2) });
    else if (raw.startsWith("*")) tokens.push({ kind: "em", text: raw.slice(1, -1) });
    else if (raw.startsWith("`")) tokens.push({ kind: "code", text: raw.slice(1, -1) });
    else if (raw.startsWith("!")) {
      // Image syntax is checked before link syntax: `![a](b)` also matches the
      // plain-link pattern, and whichever runs first decides the token.
      const imageMatch = IMAGE_PATTERN.exec(raw);
      const attachmentId = imageMatch?.[2] === undefined ? null : attachmentIdFromUrl(imageMatch[2], baseOrigin);
      if (attachmentId === null) tokens.push({ kind: "text", text: raw });
      else tokens.push({ kind: "image", text: imageMatch?.[1] ?? "", attachmentId });
    } else {
      const linkMatch = LINK_PATTERN.exec(raw);
      const link = linkMatch?.[2] === undefined ? null : normalizeLinkUrl(linkMatch[2], baseOrigin);
      if (link === null || linkMatch?.[1] === undefined) tokens.push({ kind: "text", text: raw });
      else tokens.push({ kind: "link", text: linkMatch[1], link });
    }
    index = start + raw.length;
  }
  if (index < text.length) tokens.push({ kind: "text", text: text.slice(index) });
  return tokens;
}

const LINK_PATTERN = /^\[([^\]\n]+)\]\(([^\s)]+)\)$/;

const IMAGE_PATTERN = /^!\[([^\]\n]*)\]\(([^\s)]+)\)$/;

const INLINE_PATTERN = /(!\[[^\]\n]*\]\([^\s)]+\)|\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`|\[[^\]\n]+\]\([^\s)]+\))/g;
