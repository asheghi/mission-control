import { useEffect, useState } from "preact/hooks";
import { Button, DropdownMenu, Icon, TypeIcon, toast } from "../../ui";
import { openCreateItem } from "../../lib/bus";
import * as api from "../../api.js";
import { ancestorChain } from "./activity";
import { itemFromDetailResponse } from "./data";
import type { DetailItem, DetailState } from "./types";

type Crumb = Pick<DetailItem, "id" | "title" | "type" | "parentId">;

/** Ancestors above the parent, fetched once per parent and cached per page. */
const crumbCache = new Map<number, Crumb>();

function useAncestors(parent: DetailItem | null): readonly Crumb[] {
  const [, setVersion] = useState(0);
  const parentId = parent?.id ?? null;
  const grandparentId = parent?.parentId ?? null;
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      let next = grandparentId;
      let depth = 0;
      while (next !== null && depth < 5 && !cancelled) {
        let crumb = crumbCache.get(next);
        if (crumb === undefined) {
          try {
            const response = await api.getItem(next) as { data?: { item?: unknown } };
            const item = itemFromDetailResponse({ data: response.data?.item });
            if (item === null) return;
            crumb = { id: item.id, title: item.title, type: item.type, parentId: item.parentId };
            crumbCache.set(item.id, crumb);
            if (!cancelled) setVersion((value) => value + 1);
          } catch {
            return;
          }
        }
        next = crumb.parentId;
        depth += 1;
      }
    })();
    return () => { cancelled = true; };
  }, [parentId, grandparentId]);
  return parent === null ? [] : ancestorChain<Crumb>(parent, (id) => crumbCache.get(id));
}

function itemUrl(id: number): string {
  return `${location.origin}${location.pathname}#/item/${id}`;
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard access can be refused (insecure origin, no permission); the
    // legacy path still works from a user gesture.
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.append(field);
    field.select();
    const copied = document.execCommand("copy");
    field.remove();
    return copied;
  }
}

export function DetailHeader({ detail, onDelete }: { detail: DetailState; onDelete: () => void }) {
  const item = detail.item;
  const ancestors = useAncestors(detail.parent);
  if (item === null) return null;
  const hasChildren = detail.children.length > 0;
  const copyLink = (): void => {
    void copyText(itemUrl(item.id)).then((copied) => copied ? toast.success("Link copied") : toast.error("Could not copy the link"));
  };
  const copyId = (): void => {
    void copyText(`#${item.id}`).then((copied) => copied ? toast.success(`Copied #${item.id}`) : toast.error("Could not copy the ID"));
  };
  return (
    <header class="page-header dv-header">
      <nav class="dv-crumbs" aria-label="Breadcrumb">
        <ol>
          <li><a href="#/backlog" class="dv-crumb"><Icon name="backlog" size={14} />Backlog</a></li>
          {ancestors.map((ancestor) => (
            <li key={ancestor.id}>
              <Icon name="chevronRight" size={14} class="dv-crumb-sep" />
              <a href={`#/item/${ancestor.id}`} class="dv-crumb" title={ancestor.title}>
                <TypeIcon type={ancestor.type} size={13} />
                <span class="dv-crumb-text">{ancestor.title}</span>
              </a>
            </li>
          ))}
          <li>
            <Icon name="chevronRight" size={14} class="dv-crumb-sep" />
            <span class="dv-crumb is-current" aria-current="page">
              <TypeIcon type={item.type} size={13} />
              <span class="dv-id">#{item.id}</span>
            </span>
          </li>
        </ol>
      </nav>
      <div class="dv-header-actions">
        <Button variant="ghost" size="icon-sm" aria-label="Copy link to this item" title="Copy link" onClick={copyLink}>
          <Icon name="link" size={15} />
        </Button>
        <DropdownMenu
          width={232}
          trigger={(props) => (
            <Button {...props} variant="ghost" size="icon-sm" aria-label="Item actions" title="More actions" class="dv-more">
              <Icon name="more" size={16} />
            </Button>
          )}
          items={[
            { label: "Add sub-item", icon: "plus", onSelect: () => openCreateItem({ parentId: item.id }) },
            { kind: "separator" },
            { label: "Copy link", icon: "link", onSelect: copyLink },
            { label: "Copy ID", icon: "hash", onSelect: copyId },
            { kind: "separator" },
            {
              label: hasChildren
                ? <span class="dv-menu-stack">Delete item<span class="dv-menu-hint">Move or delete its sub-items first</span></span>
                : detail.deleting ? "Deleting…" : "Delete item",
              icon: "trash",
              destructive: true,
              disabled: hasChildren || detail.deleting,
              onSelect: onDelete,
            },
          ]}
        />
      </div>
    </header>
  );
}
