import { useEffect, useRef, useState } from "preact/hooks";
import { Button } from "../../ui/primitives/Button";
import { EmptyState } from "../../ui/primitives/EmptyState";
import { Icon } from "../../ui/icons/Icon";
import { LinkButton } from "../../ui/primitives/LinkButton";
import { Skeleton } from "../../ui/primitives/Skeleton";
import { useConfirm } from "../../ui/overlays/useConfirm";
import { itemCreated } from "../../lib/bus/itemCreated";
import { AttachmentsPanel } from "./components/AttachmentsPanel";
import { BodyEditor } from "./components/BodyEditor";
import { CommentComposer } from "./components/CommentComposer";
import { DetailStatus } from "./components/DetailStatus";
import { History } from "./components/History";
import { TitleEditor } from "./components/TitleEditor";
import { Comments } from "./Comments";
import { DetailHeader } from "./Header";
import { LinkDialog } from "./links/LinkDialog";
import { Links } from "./links/Links";
import type { LinkDialogName, LinkDialogRequest } from "./Links";
import { Properties } from "./Properties";
import { SubItems } from "./SubItems";
import { useDetail } from "./hooks/useDetail";
import type { DetailViewProps } from "./types";

const TABS = ["Activity", "Attachments", "History"] as const;

function LoadingSkeleton() {
  return (
    <div class="dv-layout dv-skeleton" aria-hidden="true">
      <div class="dv-main">
        <Skeleton class="dv-sk-title" />
        <Skeleton class="dv-sk-line" style="width:92%" />
        <Skeleton class="dv-sk-line" style="width:84%" />
        <Skeleton class="dv-sk-line" style="width:60%" />
        <Skeleton class="dv-sk-block" />
      </div>
      <div class="dv-side">
        <div class="dv-card dv-sk-card">
          {[0, 1, 2, 3, 4, 5].map((index) => <Skeleton key={index} class="dv-sk-line" />)}
        </div>
      </div>
    </div>
  );
}

export function DetailView(props: DetailViewProps) {
  const detail = useDetail(props);
  const [activeTab, setActiveTab] = useState(0);
  const [linkRequest, setLinkRequest] = useState<LinkDialogRequest | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [confirm, confirmDialog] = useConfirm();
  useEffect(() => setActiveTab(0), [detail.id]);
  useEffect(() => setLinkRequest(null), [detail.id]);

  // A sub-item created through the shell's dialog shows up at once.
  const reloadRef = useRef(detail.reload);
  reloadRef.current = detail.reload;
  useEffect(() => itemCreated.listen(() => reloadRef.current()), []);

  const openLinkDialog = (name: LinkDialogName, returnFocus: HTMLElement | null): void => setLinkRequest({ name, returnFocus });

  if (detail.id === null || detail.notFound) {
    return (
      <div class="page dv-page">
        <div class="page-header dv-header"><nav class="dv-crumbs" aria-label="Breadcrumb"><ol><li><a href="#/backlog" class="dv-crumb"><Icon name="backlog" size={14} />Backlog</a></li></ol></nav></div>
        <div class="page-body">
          <h1 class="sr-only">Item not found</h1>
          <EmptyState icon="search" title="Item not found" class="dv-state"
            description="The requested item does not exist or is no longer available. It may have been deleted."
            action={<LinkButton href="#/backlog" variant="outline" icon="chevronLeft">Back to backlog</LinkButton>} />
          <DetailStatus detail={detail}>Item not found.</DetailStatus>
        </div>
      </div>
    );
  }

  if (detail.item === null) {
    return (
      <div class="page dv-page">
        <div class="page-header dv-header"><nav class="dv-crumbs" aria-label="Breadcrumb"><ol><li><a href="#/backlog" class="dv-crumb"><Icon name="backlog" size={14} />Backlog</a></li></ol></nav></div>
        <div class="page-body dv-body">
          <h1 class="sr-only">{detail.loading ? "Loading item…" : "Could not load item"}</h1>
          {detail.error === "" ? <LoadingSkeleton /> : (
            // A visible error is announced assertively; the polite region below
            // keeps carrying progress messages, so a failure is not queued
            // behind them.
            <div class="error-banner dv-error" role="alert">
              <EmptyState icon="alert" title="Could not load item" description={detail.error}
                action={<Button variant="outline" icon="activity" onClick={detail.retry}>Retry</Button>} />
            </div>
          )}
          <DetailStatus detail={detail}>{detail.error}</DetailStatus>
        </div>
      </div>
    );
  }

  const item = detail.item;
  const tabbar = (
    <div class="dv-tabs" role="tablist" aria-label="Item activity">
      {TABS.map((name, index) => (
        <button key={name} ref={(element) => { tabRefs.current[index] = element; }} type="button" class="dv-tab" role="tab"
          id={`detail-tab-${index}`} aria-controls={`detail-panel-${index}`} aria-selected={activeTab === index}
          tabIndex={activeTab === index ? 0 : -1} onClick={() => setActiveTab(index)}
          onKeyDown={(event) => {
            const next = event.key === "ArrowRight" ? (index + 1) % TABS.length
              : event.key === "ArrowLeft" ? (index + TABS.length - 1) % TABS.length
              : event.key === "Home" ? 0 : event.key === "End" ? TABS.length - 1 : null;
            if (next === null) return;
            event.preventDefault();
            setActiveTab(next);
            tabRefs.current[next]?.focus();
          }}>
          {name}
          {name === "Attachments" && detail.attachments.length > 0 ? <span class="dv-tab-count">{detail.attachments.length}</span> : null}
        </button>
      ))}
    </div>
  );

  const requestDelete = (): void => {
    void detail.deleteItem((id) => confirm({
      title: `Delete #${id}?`,
      description: `“${item.title}” and its comments, history, and attachments will be permanently deleted. This cannot be undone.`,
      confirmLabel: "Delete item",
      destructive: true,
    }));
  };

  return (
    <div class="page dv-page">
      <DetailStatus detail={detail} />
      <DetailHeader detail={detail} onDelete={requestDelete} />
      <div class="page-body dv-body">
        <h1 class="detail-page-title sr-only">Work item #{item.id}</h1>
        <div class="dv-layout">
          <div class="dv-main">
            <div class="dv-title-area"><TitleEditor detail={detail} /></div>
            {/* The description and its sub-items are one document; the
                activity tabs follow directly, with the composer on top of a
                newest-first feed. */}
            <div class="detail-body dv-content">
              <BodyEditor detail={detail} />
              <SubItems detail={detail} />
            </div>
            <section class="dv-activity" aria-label="Activity">
              {tabbar}
              {/* Keep drafts mounted across tabs. */}
              <div id="detail-panel-0" class="dv-panel" role="tabpanel" aria-labelledby="detail-tab-0" hidden={activeTab !== 0}>
                <CommentComposer detail={detail} />
                <Comments key={detail.id} detail={detail} />
              </div>
              <div id="detail-panel-1" class="dv-panel" role="tabpanel" aria-labelledby="detail-tab-1" hidden={activeTab !== 1}>
                <AttachmentsPanel key={detail.id} detail={detail} />
              </div>
              <div id="detail-panel-2" class="dv-panel" role="tabpanel" aria-labelledby="detail-tab-2" hidden={activeTab !== 2}>
                <History detail={detail} />
              </div>
            </section>
          </div>
          <aside class="dv-side" aria-label="Item properties and links">
            <Properties detail={detail} onChangeParent={(trigger) => openLinkDialog("parent", trigger)} />
            <Links key={detail.id} detail={detail} onAdd={(trigger) => openLinkDialog("related", trigger)} />
          </aside>
        </div>
      </div>
      <LinkDialog detail={detail} request={linkRequest} onClose={() => setLinkRequest(null)} />
      {confirmDialog}
    </div>
  );
}
