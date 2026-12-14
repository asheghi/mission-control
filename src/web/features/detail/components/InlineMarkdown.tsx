import type { InlineToken } from "../types";
import { MentionText } from "./MentionText";
import { InlineAttachment } from "./InlineAttachment";

export function InlineMarkdown({ token }: { token: InlineToken }) {
  if (token.kind === "text") return <MentionText text={token.text} />;
  if (token.kind === "strong") return <strong>{token.text}</strong>;
  if (token.kind === "em") return <em>{token.text}</em>;
  if (token.kind === "code") return <code translate={false}>{token.text}</code>;
  if (token.kind === "image") return <InlineAttachment id={token.attachmentId} alt={token.text} />;
  return token.link.external
    ? <a href={token.link.href} target="_blank" rel="noopener noreferrer">{token.text}</a>
    : <a href={token.link.href}>{token.text}</a>;
}
