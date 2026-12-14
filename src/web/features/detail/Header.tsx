import { useEffect, useState } from "preact/hooks";
import { Button } from "../../ui/primitives/Button";
import { DropdownMenu } from "../../ui/overlays/DropdownMenu";
import { Icon } from "../../ui/icons/Icon";
import { TypeIcon } from "../../ui/work/TypeIcon";
import { toast } from "../../ui/toast/toast";
import { openCompose } from "../../lib/bus/openCompose";
import { openCreateItem } from "../../lib/bus/openCreateItem";
import { isRecord } from "../../lib/isRecord";
import { getItem } from "../../api/getItem";
import { ancestorChain } from "./activity/ancestorChain";
import { itemFromDetailResponse } from "./data/itemFromDetailResponse";
import type { DetailItem, DetailState } from "./types";

type Crumb = Pick<DetailItem, "id" | "title" | "type" | "parentId">;

/** Ancestors above the parent, fetched once per parent and cached per page. */
const crumbCache = new Map<number, Crumb>();

function useAncestors(parent: DetailItem | null): readonly Crumb[] {
  const [, setVersion] = useState(0);
  const parentId = parent?.id ?? null;
  const grandparentId = parent?.parentId ?? null;
  useEffect(() => {
    const live = { cancelled: false };
    const cancelled = (): boolean => live.cancelled;
    void (async () => {
      let next = grandparentId;
      let depth = 0;
      while (next !== null && depth < 5 && !cancelled()) {
        let crumb = crumbCache.get(next);
        if (crumb === undefined) {
          try {
            const response = await getItem(next);
            const item = itemFromDetailResponse({ data: isRecord(response.data) ? response.data["item"] : undefined });
            if (item === null) return;
            crumb = { id: item.id, title: item.title, type: item.type, parentId: item.parentId };
            crumbCache.set(item.id, crumb);
            if (!cancelled()) setVersion((value) => value + 1);
          } catch {
            return;
          }
        }
        next = crumb.parentId;
        depth += 1;
      }
    })();
    return () => { live.cancelled = true; };
  }, [parentId, grandparentId]);
  return parent === null ? [] : ancestorChain<Crumb>(parent, (id) => crumbCache.get(id));
}

function itemUrl(id: number): string {
  return `${location.origin}${location.pathname}#/item/${id}`;
}

/**
 * Copies `text`, or, where clipboard access is refused (insecure origin, no
 * permission), shows it selected in a prompt so the user can copy it by hand.
 * Resolves true only when the clipboard write itself succeeded.
 */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    window.prompt("Copy with Ctrl+C / ⌘C:", text);
    return false;
  }
}

export function DetailHeader({ detail, onDelete }: { detail: DetailState; onDelete: () => void }) {
  const item = detail.item;
  const ancestors = useAncestors(detail.parent);
  if (item === null) return null;
  const hasChildren = detail.children.length > 0;
  const copyLink = (): void => {
    void copyText(itemUrl(item.id)).then((copied) => { if (copied) toast.success("Link copied"); });
  };
  const copyId = (): void => {
    void copyText(`#${item.id}`).then((copied) => { if (copied) toast.success(`Copied #${item.id}`); });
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
            { label: "Compose sub-items with AI", icon: "sparkles", onSelect: () => { openCompose({ parentId: item.id }); } },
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
