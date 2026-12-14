import { addDays } from "../../../lib/dates/addDays";
import { formatDueDate } from "../../../lib/dates/formatDueDate";
import { localToday } from "../../../lib/dates/localToday";
import { Icon } from "../../../ui/icons/Icon";
import { Input } from "../../../ui/primitives/Input";

export function BulkDueContent({ close, apply }: { close: () => void; apply: (date: string | null) => void }) {
  const today = localToday();
  const nextMonday = addDays(today, ((8 - new Date().getDay()) % 7) || 7);
  const quick: readonly [string, string][] = [
    ["Today", today],
    ["Tomorrow", addDays(today, 1)],
    ["Next week", nextMonday],
    ["In 2 weeks", addDays(today, 14)],
  ];
  return (
    <div class="due-picker">
      <div class="due-picker-quick">
        {quick.map(([label, date]) => (
          <button key={label} type="button" class="ui-menu-item" onClick={() => { close(); apply(date); }}>
            <span class="ui-menu-item-label">{label}</span>
            <span class="muted">{formatDueDate(date)}</span>
          </button>
        ))}
      </div>
      <div class="due-picker-custom">
        <Input
          type="date"
          data-autofocus
          aria-label="Due date"
          onChange={(event) => {
            const next = event.currentTarget.value;
            if (next !== "") { close(); apply(next); }
          }}
        />
      </div>
      <button type="button" class="ui-menu-item ui-menu-item-destructive" onClick={() => { close(); apply(null); }}>
        <Icon name="x" size={14} /> <span class="ui-menu-item-label">Clear due date</span>
      </button>
    </div>
  );
}
