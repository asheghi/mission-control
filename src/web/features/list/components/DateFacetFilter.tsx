import { useState } from "preact/hooks";
import { Badge } from "../../../ui/primitives/Badge";
import { Button } from "../../../ui/primitives/Button";
import { cn } from "../../../ui/primitives/cn";
import { Icon } from "../../../ui/icons/Icon";
import { Input } from "../../../ui/primitives/Input";
import { Popover } from "../../../ui/overlays/Popover";
import { DATE_PRESETS } from "../filters/dates/DATE_PRESETS";
import { dateFacetLabel } from "../filters/dates/dateFacetLabel";
import { parseDateFacet } from "../filters/dates/parseDateFacet";
import type { DateFacetField } from "../filters/dates/types";

interface DateFacetFilterProps {
  field: DateFacetField;
  title: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

function RangeForm({ field, value, onApply }: { field: DateFacetField; value: string; onApply: (value: string) => void }) {
  const current = parseDateFacet(field, value);
  const [from, setFrom] = useState(current?.kind === "range" ? current.from : "");
  const [to, setTo] = useState(current?.kind === "range" ? current.to : "");
  const invalid = (from === "" && to === "") || (from !== "" && to !== "" && from > to);
  return (
    <form
      class="wl-date-range"
      onSubmit={(event) => {
        event.preventDefault();
        if (!invalid) onApply(`${from}..${to}`);
      }}
    >
      <p class="wl-date-heading">Custom range</p>
      <div class="wl-date-inputs">
        <label><span>From</span><Input type="date" name={`${field}-from`} value={from} max={to || undefined} onInput={(event) => setFrom(event.currentTarget.value)} /></label>
        <label><span>To</span><Input type="date" name={`${field}-to`} value={to} min={from || undefined} onInput={(event) => setTo(event.currentTarget.value)} /></label>
      </div>
      <Button type="submit" size="sm" class="wl-date-apply" disabled={invalid}>Apply range</Button>
    </form>
  );
}

/** A dashed facet button with relative presets and a custom from–to range. */
export function DateFacetFilter({ field, title, value, onChange, disabled = false }: DateFacetFilterProps) {
  const label = dateFacetLabel(field, value);
  const presets = field === "due" ? DATE_PRESETS.due : DATE_PRESETS.past;
  return (
    <Popover
      role="dialog"
      align="start"
      width={264}
      trigger={(props) => {
        const { ref, ...rest } = props;
        return (
          <button
            type="button"
            ref={ref}
            class={cn("wl-facet", value !== "" && "is-active", field === "due" && value === "overdue" && "is-overdue")}
            data-facet={field}
            disabled={disabled}
            aria-label={value === "" ? `Filter by ${title.toLowerCase()} date` : `${title}: ${label}. Change filter`}
            {...rest}
          >
            <Icon name={field === "due" ? "calendar" : "clock"} size={14} />
            <span>{title}</span>
            {value !== "" ? (
              <>
                <span class="wl-facet-sep" aria-hidden="true" />
                <Badge variant="secondary" class="wl-facet-value"><span>{label}</span></Badge>
              </>
            ) : null}
          </button>
        );
      }}
    >
      {(close) => (
        <div class="wl-date-facet">
          <div class="wl-date-presets" role="group" aria-label={`${title} presets`}>
            {presets.map((preset) => (
              <button
                key={preset.value}
                type="button"
                class={cn("wl-date-preset", value === preset.value && "is-selected")}
                aria-pressed={value === preset.value}
                onClick={() => { close(); onChange(value === preset.value ? "" : preset.value); }}
              >
                <span>{preset.label}</span>
                {value === preset.value ? <Icon name="check" size={14} /> : null}
              </button>
            ))}
          </div>
          <RangeForm field={field} value={value} onApply={(range) => { close(); onChange(range); }} />
          {value !== "" ? (
            <button type="button" class="ui-command-create wl-facet-clear" onClick={() => { close(); onChange(""); }}>
              <Icon name="x" size={14} /> Clear filter
            </button>
          ) : null}
        </div>
      )}
    </Popover>
  );
}
