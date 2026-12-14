// ⌘K command palette: jump to any view, search work items by title/body or
// #id, and run global actions — the keyboard front door to the whole app.
import { getItem } from "../api/getItem";
import { listItems } from "../api/listItems";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { openCreateItem } from "../lib/bus/openCreateItem";
import { paletteRequests } from "../lib/bus/paletteRequests";
import type { WorkItem } from "../lib/types";
import { Command, type CommandItem } from "../ui/overlays/Command";
import { Dialog } from "../ui/overlays/Dialog";
import { Icon, type IconName } from "../ui/icons/Icon";
import { Kbd } from "../ui/primitives/Kbd";
import { StatusIcon } from "../ui/work/StatusIcon";
import { TypeIcon } from "../ui/work/TypeIcon";

export interface PaletteAction {
  readonly id: string;
  readonly label: string;
  readonly icon: IconName;
  readonly shortcut?: string;
  readonly keywords?: string;
  readonly run: () => void;
}

const SEARCH_DEBOUNCE_MS = 150;

function matches(text: string, query: string): boolean {
  const haystack = text.toLowerCase();
  return query.toLowerCase().split(/\s+/).filter(Boolean).every((word) => haystack.includes(word));
}

export function CommandPalette({ navigation, actions }: { navigation: readonly PaletteAction[]; actions: readonly PaletteAction[] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<readonly WorkItem[]>([]);
  const generation = useRef(0);

  useEffect(() => paletteRequests.listen(() => {
    setQuery("");
    setResults([]);
    setOpen(true);
  }), []);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim().replace(/^#/, "");
    if (trimmed === "") {
      setResults([]);
      return;
    }
    const request = ++generation.current;
    const timer = setTimeout(() => {
      const byId = /^\d+$/.test(trimmed)
        ? getItem(Number(trimmed)).then((response) => [(response.data as { item: WorkItem }).item], () => [])
        : Promise.resolve([] as WorkItem[]);
      const byText = listItems({ q: trimmed, limit: 8 }).then((response) => response.data as WorkItem[], () => []);
      void Promise.all([byId, byText]).then(([exact, found]) => {
        if (request !== generation.current) return;
        const seen = new Set<number>();
        setResults([...exact, ...found].filter((item) => !seen.has(item.id) && seen.add(item.id)));
      });
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query, open]);

  const close = () => setOpen(false);
  const items = useMemo<CommandItem[]>(() => {
    const q = query.trim();
    const toCommand = (group: string) => (action: PaletteAction): CommandItem => ({
      id: action.id,
      label: action.label,
      group,
      icon: <Icon name={action.icon} size={15} />,
      ...(action.shortcut !== undefined ? { hint: <Kbd>{action.shortcut}</Kbd> } : {}),
      onSelect: () => { close(); action.run(); },
    });
    const work: CommandItem[] = results.map((item) => ({
      id: `item-${item.id}`,
      label: item.title,
      group: "Work items",
      icon: <StatusIcon status={item.status} />,
      hint: <span class="palette-item-hint"><TypeIcon type={item.type} size={12} />#{item.id}</span>,
      onSelect: () => { close(); location.hash = `#/item/${item.id}`; },
    }));
    const filterActions = (list: readonly PaletteAction[]) =>
      q === "" ? list : list.filter((action) => matches(`${action.label} ${action.keywords ?? ""}`, q));
    const create: CommandItem[] = q !== "" && !/^#?\d+$/.test(q) ? [{
      id: "create-from-query",
      label: `Create “${q}”`,
      group: "Actions",
      icon: <Icon name="plus" size={15} />,
      onSelect: () => { close(); openCreateItem(); setTimeout(() => {
        const input = document.getElementById("create-item-title") as HTMLInputElement | null;
        if (input !== null) { input.value = q; input.dispatchEvent(new Event("input", { bubbles: true })); }
      }, 0); },
    }] : [];
    return [
      ...work,
      ...filterActions(actions).map(toCommand("Actions")),
      ...create,
      ...filterActions(navigation).map(toCommand("Navigate")),
    ];
  }, [results, query, navigation, actions]);

  return (
    <Dialog open={open} onOpenChange={setOpen} size="lg" class="command-palette" title={<span class="sr-only">Command palette</span>} hideClose>
      <Command
        items={items}
        filter={false}
        query={query}
        onQueryChange={setQuery}
        placeholder="Search work items, jump to a view, or run a command…"
        emptyText={query.trim() === "" ? "Type to search." : "No matching items or commands."}
        maxHeight={420}
      />
      <div class="palette-footer">
        <span><Kbd>↑</Kbd><Kbd>↓</Kbd> navigate</span>
        <span><Kbd>Enter</Kbd> open</span>
        <span><Kbd>Esc</Kbd> close</span>
      </div>
    </Dialog>
  );
}
