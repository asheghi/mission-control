import { tokenizeInline } from "../helpers/tokenizeInline";
import { InlineMarkdown } from "./InlineMarkdown";

export function InlineLine({ text }: { text: string }) {
  return <>{tokenizeInline(text, location.origin).map((token, index) => <InlineMarkdown key={index} token={token} />)}</>;
}
