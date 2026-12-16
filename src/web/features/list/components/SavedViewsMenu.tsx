import { useState } from "preact/hooks";
import { Button } from "../../../ui/primitives/Button";
import { cn } from "../../../ui/primitives/cn";
import { Icon } from "../../../ui/icons/Icon";
import { Input } from "../../../ui/primitives/Input";
import { Popover } from "../../../ui/overlays/Popover";
import { toast } from "../../../ui/toast/toast";
import { encodeListFiltersHash } from "../filters/encodeListFiltersHash";
import { parseListFiltersHash } from "../filters/parseListFiltersHash";
import { sanitizeListFilters } from "../filters/sanitizeListFilters";
import type { ListState } from "../types";
import { savedViewsStore } from "../views/savedViewsStore";
import type { SavedView } from "../views/types";

function queryOf(hash: string): string {
  const separator = hash.indexOf("?");
  return separator === -1 ? "" : hash.slice(separator + 1);
}

/** Save the current filters, search, and sort under a name, and switch between saved views. */
export function SavedViewsMenu({ list }: { list: ListState }) {
  const [views, setViews] = useState<readonly SavedView[]>(() => savedViewsStore.list());
  const [name, setName] = useState("");
  const current = queryOf(encodeListFiltersHash(list.filters));
  const active = views.find((view) => view.query === current);
  return (
    <Popover
      role="dialog"
      align="end"
      width={280}
      onOpenChange={(open) => { if (open) setViews(savedViewsStore.list()); }}
      trigger={(props) => {
        const { ref, ...rest } = props;
        return (
          <Button variant="outline" size="sm" icon="layers" class="wl-views-trigger" elementRef={ref} disabled={list.bulkBusy} {...rest}>
            {active?.name ?? "Views"}
          </Button>
        );
      }}
    >
      {(close) => (
        <div class="wl-views">
          <p class="wl-date-heading">Saved views</p>
          {views.length === 0 ? <p class="wl-views-empty">Save a combination of filters, search, and sort to come back to it.</p> : (
            <ul class="wl-views-list">
              {views.map((view) => (
                <li key={view.name} class={cn(view === active && "is-active")}>
                  <button
                    type="button"
                    class="wl-view-apply"
                    onClick={() => { close(); list.replaceFilters(sanitizeListFilters(parseListFiltersHash(`#/list?${view.query}`))); }}
                  >
                    {view === active ? <Icon name="check" size={14} /> : <Icon name="filter" size={14} />}
                    <span>{view.name}</span>
                  </button>
                  <button type="button" class="wl-view-delete" aria-label={`Delete view ${view.name}`} onClick={() => setViews(savedViewsStore.remove(view.name))}>
                    <Icon name="trash" size={13} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <form
            class="wl-views-save"
            onSubmit={(event) => {
              event.preventDefault();
              if (name.trim() === "") return;
              setViews(savedViewsStore.save(name, current));
              toast({ title: `Saved view “${name.trim()}”` });
              setName("");
            }}
          >
            <Input name="view-name" placeholder="Name the current view…" maxLength={60} value={name} onInput={(event) => setName(event.currentTarget.value)} />
            <Button type="submit" size="sm" disabled={name.trim() === ""}>Save</Button>
          </form>
        </div>
      )}
    </Popover>
  );
}
