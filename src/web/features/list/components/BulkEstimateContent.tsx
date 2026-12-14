import { useState } from "preact/hooks";
import { Button } from "../../../ui/primitives/Button";
import { Icon } from "../../../ui/icons/Icon";
import { Input } from "../../../ui/primitives/Input";

const ESTIMATE_SCALE = [0, 1, 2, 3, 5, 8, 13, 21] as const;

export function BulkEstimateContent({ close, apply }: { close: () => void; apply: (estimate: number | null) => void }) {
  const [custom, setCustom] = useState("");
  return (
    <div class="estimate-picker">
      <div class="estimate-grid" role="group" aria-label="Estimate in points">
        {ESTIMATE_SCALE.map((points, index) => (
          <Button key={points} size="sm" variant="outline" data-autofocus={index === 1 || undefined} onClick={() => { close(); apply(points); }}>{points}</Button>
        ))}
      </div>
      <form
        class="estimate-custom"
        onSubmit={(event) => {
          event.preventDefault();
          const parsed = Number(custom);
          if (custom.trim() !== "" && Number.isInteger(parsed) && parsed >= 0 && parsed <= 999) { close(); apply(parsed); }
        }}
      >
        <Input type="number" min={0} max={999} placeholder="Custom" value={custom} aria-label="Custom estimate" onInput={(event) => setCustom(event.currentTarget.value)} />
        <Button type="submit" size="sm" variant="secondary">Set</Button>
      </form>
      <button type="button" class="ui-menu-item ui-menu-item-destructive" onClick={() => { close(); apply(null); }}>
        <Icon name="x" size={14} /> <span class="ui-menu-item-label">Clear estimate</span>
      </button>
    </div>
  );
}
