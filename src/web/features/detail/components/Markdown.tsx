import { useMemo } from "preact/hooks";
import { parseBlocks } from "../helpers/parseBlocks";
import { InlineLine } from "./InlineLine";

/** Markdown-lite: headings, lists, quotes, code fences, and inline syntax. */
export function Markdown({ children }: { children: string }) {
  const blocks = useMemo(() => parseBlocks(children), [children]);
  return (
    <div class="markdown">
      {blocks.map((block, blockIndex) => {
        if (block.kind === "heading") {
          const Tag = block.level === 1 ? "h3" : block.level === 2 ? "h4" : "h5";
          return <Tag key={blockIndex} class={`md-h md-h${block.level}`}><InlineLine text={block.text} /></Tag>;
        }
        if (block.kind === "list") {
          const items = block.items.map((item, itemIndex) => <li key={itemIndex}><InlineLine text={item} /></li>);
          return block.ordered ? <ol key={blockIndex}>{items}</ol> : <ul key={blockIndex}>{items}</ul>;
        }
        if (block.kind === "code") return <pre key={blockIndex} class="md-code"><code translate={false}>{block.text}</code></pre>;
        const lines = block.lines.map((line, lineIndex) => (
          <span key={lineIndex}>{lineIndex > 0 ? <br /> : null}<InlineLine text={line} /></span>
        ));
        return block.kind === "quote" ? <blockquote key={blockIndex}><p>{lines}</p></blockquote> : <p key={blockIndex}>{lines}</p>;
      })}
    </div>
  );
}
