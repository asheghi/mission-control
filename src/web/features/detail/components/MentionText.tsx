/** Plain text with @mentions set off, so a reader sees who was notified. */
export function MentionText({ text }: { text: string }) {
  const parts = text.split(/(?<=^|\s)(@[A-Za-z0-9][A-Za-z0-9_.-]*)/);
  if (parts.length === 1) return <>{text}</>;
  return <>{parts.map((part, index) => index % 2 === 1 ? <span key={index} class="dv-mention">{part}</span> : part)}</>;
}
