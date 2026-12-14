import { useMemo, useRef, useState } from "preact/hooks";
import { Avatar } from "../../ui/primitives/Avatar";
import { Button } from "../../ui/primitives/Button";
import { Icon } from "../../ui/icons/Icon";
import { Kbd } from "../../ui/primitives/Kbd";
import { Textarea } from "../../ui/primitives/Textarea";
import { useConfirm } from "../../ui/overlays/useConfirm";
import { useDirectory } from "../../lib/directory/useDirectory";
import { buildActivity } from "./activity/buildActivity";
import { canEditComment } from "./activity/canEditComment";
import { historySentence } from "./activity/historySentence";
import type { ActivityEntry } from "./activity";
import { ChangeValues } from "./components/ChangeValues";
import { HISTORY_ICONS } from "./components/HISTORY_ICONS";
import { Markdown } from "./components/Markdown";
import { TimeAgo } from "./components/TimeAgo";
import type { DetailComment, DetailState } from "./types";

const INITIAL_COMMENT_COUNT = 10;
const OLDER_COMMENT_BATCH_SIZE = 10;

/**
 * The activity feed: comments as cards, interleaved with compact one-line
 * history events, newest first.
 *
 * Comments are disclosed in batches — the newest ten, then "show older" adds
 * ten more beneath — and history is bounded to the same stretch of time while
 * older comments are hidden (see `buildActivity`).
 */
export function Comments({ detail }: { detail: DetailState }) {
  const [olderShown, setOlderShown] = useState(0);
  const [announcement, setAnnouncement] = useState("");
  const [confirm, confirmDialog] = useConfirm();
  const directory = useDirectory();
  const comments = detail.comments;
  const visibleStart = Math.max(0, comments.length - INITIAL_COMMENT_COUNT - olderShown);
  const olderCount = visibleStart;
  const visibleComments = useMemo(() => comments.slice(visibleStart), [comments, visibleStart]);
  const feed = useMemo(() => buildActivity(visibleComments, detail.history, olderCount > 0), [visibleComments, detail.history, olderCount]);
  const showOlder = (): void => {
    const count = Math.min(OLDER_COMMENT_BATCH_SIZE, olderCount);
    setOlderShown((shown) => shown + count);
    setAnnouncement(`Showing ${count} older ${count === 1 ? "comment" : "comments"}.`);
  };
  const colorOf = (id: number): string | undefined => directory.participants.find((participant) => participant.id === id)?.avatarColor;
  const meId = directory.me?.id ?? null;
  return (
    <section class="detail-comments dv-feed-section" aria-labelledby="comments-heading">
      <h2 id="comments-heading" class="sr-only">Comments and activity</h2>
      {feed.length === 0 ? <p class="dv-empty-line">No activity yet. Start the conversation above.</p> : (
        <ol id="comment-thread" class="dv-feed">
          {feed.map((entry) => entry.kind === "comment"
            ? <CommentCard key={entry.key} comment={entry.comment} detail={detail} canEdit={canEditComment(entry.comment, meId)} color={colorOf(entry.comment.author.id)} confirm={confirm} />
            : <EventLine key={entry.key} entry={entry} />)}
        </ol>
      )}
      {comments.length === 0 ? null : <>
        {olderCount > 0 ? (
          <button type="button" class="show-older-comments dv-show-older" aria-controls="comment-thread" onClick={showOlder}>
            <Icon name="chevronDown" size={14} />Show older comments ({olderCount})
          </button>
        ) : null}
        <p class="sr-only" role="status" aria-live="polite" aria-atomic="true">{announcement}</p>
      </>}
      {confirmDialog}
    </section>
  );
}

function EventLine({ entry }: { entry: Extract<ActivityEntry, { kind: "event" }> }) {
  const { description } = entry;
  return (
    <li class="dv-feed-item dv-event" title={historySentence(entry.entry.actorName, description)}>
      <span class="dv-gutter" aria-hidden="true"><span class={`dv-event-icon dv-event-${description.kind}`}><Icon name={HISTORY_ICONS[description.kind]} size={12} /></span></span>
      <p class="dv-event-text">
        <strong>{entry.entry.actorName}</strong> {description.verb}
        <ChangeValues from={description.from} to={description.to} />
        <span class="dv-dot" aria-hidden="true">·</span>
        <TimeAgo iso={entry.entry.createdAt} />
      </p>
    </li>
  );
}

function CommentCard({ comment, detail, canEdit, color, confirm }: {
  comment: DetailComment;
  detail: DetailState;
  canEdit: boolean;
  color: string | undefined;
  confirm: (options: { title: string; description?: string; confirmLabel?: string; destructive?: boolean }) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(comment.body);
  const [busy, setBusy] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const startEdit = (): void => {
    setDraft(comment.body);
    setEditing(true);
  };
  const stopEdit = (): void => {
    setEditing(false);
    requestAnimationFrame(() => editButton.current?.focus());
  };
  const save = async (): Promise<void> => {
    if (busy) return;
    const value = draft.trim();
    if (value === "" || value === comment.body) { stopEdit(); return; }
    setBusy(true);
    const saved = await detail.editComment(comment.id, value);
    setBusy(false);
    if (saved) stopEdit();
  };
  const remove = async (): Promise<void> => {
    if (busy) return;
    const ok = await confirm({
      title: "Delete this comment?",
      description: "The comment is removed for everyone. This cannot be undone.",
      confirmLabel: "Delete comment",
      destructive: true,
    });
    if (!ok) return;
    setBusy(true);
    await detail.deleteComment(comment.id);
    setBusy(false);
  };
  const headingId = `comment-${comment.id}-author`;
  return (
    <li class="dv-feed-item">
      <span class="dv-gutter" aria-hidden="true">
        <Avatar name={comment.author.name} kind={comment.author.kind} size="md" {...(color !== undefined ? { color } : {})} />
      </span>
      <article class="comment dv-comment" aria-labelledby={headingId}>
        <header class="comment-head dv-comment-head">
          <strong id={headingId} class="dv-comment-author">{comment.author.name}</strong>
          {comment.author.kind === "agent" ? <span class="dv-agent-tag">agent</span> : null}
          <TimeAgo iso={comment.createdAt} />
          {comment.editedAt === null ? null : <span class="dv-edited" title={`Edited ${new Date(comment.editedAt).toLocaleString()}`}>(edited)</span>}
          {canEdit && !editing ? (
            <span class="dv-comment-actions">
              <button ref={editButton} type="button" class="dv-icon-btn" aria-label="Edit comment" title="Edit" disabled={busy} onClick={startEdit}><Icon name="pencil" size={14} /></button>
              <button type="button" class="dv-icon-btn dv-danger" aria-label="Delete comment" title="Delete" disabled={busy} onClick={() => void remove()}><Icon name="trash" size={14} /></button>
            </span>
          ) : null}
        </header>
        {editing ? (
          <form class="dv-comment-edit" onSubmit={(event) => { event.preventDefault(); void save(); }}>
            <label class="sr-only" for={`comment-edit-${comment.id}`}>Edit comment</label>
            <Textarea
              id={`comment-edit-${comment.id}`}
              value={draft}
              rows={3}
              maxLength={100_000}
              autoFocus
              disabled={busy}
              onInput={(event) => setDraft(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") { event.preventDefault(); stopEdit(); }
                if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) { event.preventDefault(); void save(); }
              }}
            />
            <div class="dv-comment-edit-actions">
              <span class="dv-hint"><Kbd>Ctrl</Kbd><Kbd>↵</Kbd> to save · <Kbd>Esc</Kbd> to cancel</span>
              <Button size="sm" variant="ghost" onClick={stopEdit} disabled={busy}>Cancel</Button>
              <Button size="sm" type="submit" loading={busy} disabled={draft.trim() === ""}>Save</Button>
            </div>
          </form>
        ) : <div class="dv-comment-body"><Markdown>{comment.body}</Markdown></div>}
      </article>
    </li>
  );
}
