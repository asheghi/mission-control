import type { ComponentChildren } from "preact";

export function PropertyRow({ label, children, id }: { label: string; children: ComponentChildren; id?: string }) {
  return (
    <div class="dv-prop" id={id}>
      <dt class="dv-prop-label">{label}</dt>
      <dd class="dv-prop-value">{children}</dd>
    </div>
  );
}
