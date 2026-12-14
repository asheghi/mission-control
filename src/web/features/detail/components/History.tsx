import { useMemo } from "preact/hooks";
import { Icon } from "../../../ui/icons/Icon";
import { absoluteTime } from "../../../lib/dates/absoluteTime";
import { boundDiff } from "../helpers/boundDiff";
import { diffLines } from "../helpers/diffLines";
import { describeHistory } from "../activity/describeHistory";
import { historySentence } from "../activity/historySentence";
import type { DetailHistoryEntry, DetailState, DiffOperation } from "../types";
import { HISTORY_ICONS } from "./HISTORY_ICONS";
import { ChangeValues } from "./ChangeValues";
import { TimeAgo } from "./TimeAgo";

/** The full audit trail: every change, expandable to its before/after values. */
export function History({ detail }: { detail: DetailState }) {
  const entries = useMemo(() => newestFirst(detail.history), [detail.history]);
  return (
    <section class="detail-history dv-history" aria-labelledby="history-heading">
      <h2 id="history-heading" class="sr-only">History</h2>
      {entries.length === 0 ? <p class="dv-empty-line">No history yet.</p> : (
        <ol class="dv-history-list">
          {entries.map((entry) => {
            if (entry.field === "body" && (typeof entry.oldValue === "string" || typeof entry.newValue === "string")) {
              return <HistoryBody key={entry.id} entry={entry} expanded={detail.expandedHistory.has(entry.id)} onToggle={() => detail.toggleHistory(entry.id)} />;
            }
            const description = describeHistory(entry);
            const expanded = detail.expandedHistory.has(entry.id);
            return (
              <li class="history-diff-group dv-history-item" key={entry.id}>
                <button class="history-entry diff-row dv-history-row" type="button" aria-expanded={expanded} onClick={() => detail.toggleHistory(entry.id)}
                  title={historySentence(entry.actorName, description)}>
                  <span class="dv-event-icon" aria-hidden="true"><Icon name={HISTORY_ICONS[description.kind]} size={12} /></span>
                  <span class="dv-history-text"><strong>{entry.actorName}</strong> {description.verb}<ChangeValues from={description.from} to={description.to} /></span>
                  <TimeAgo iso={entry.createdAt} />
                  <Icon name={expanded ? "chevronDown" : "chevronRight"} size={14} class="diff-caret" />
                </button>
                <div class="history-values dv-history-values" hidden={!expanded}>
                  <HistoryValue label="Field" value={entry.field} />
                  <HistoryValue label="Before" value={entry.oldValue} />
                  <HistoryValue label="After" value={entry.newValue} />
                  <HistoryValue label="When" value={absoluteTime(entry.createdAt)} />
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/**
 * One description change. The row's `+n/−n` counts and its diff are both
 * derived from `diffLines`, which builds an O(n·m) LCS table, so neither is
 * computed until the row is actually expanded. A collapsed history of a hundred
 * large edits therefore costs nothing to render.
 */
function HistoryBody({ entry, expanded, onToggle }: { entry: DetailHistoryEntry; expanded: boolean; onToggle: () => void }) {
  const bounded = useMemo(
    () => (expanded ? boundDiff(diffLines(entry.oldValue, entry.newValue)) : null),
    [expanded, entry.oldValue, entry.newValue],
  );
  const operations = bounded?.operations ?? EMPTY_DIFF;
  const added = operations.reduce((total, operation) => operation.type === "add" ? total + 1 : total, 0);
  const removed = operations.reduce((total, operation) => operation.type === "del" ? total + 1 : total, 0);
  const description = describeHistory(entry);
  return (
    <li class="history-diff-group dv-history-item">
      <button class="history-entry diff-row dv-history-row" type="button" aria-expanded={expanded} onClick={onToggle}>
        <span class="dv-event-icon" aria-hidden="true"><Icon name={HISTORY_ICONS[description.kind]} size={12} /></span>
        <span class="dv-history-text">
          <strong>{entry.actorName}</strong> <span class="diff-label">{description.verb}</span>
          {expanded ? <span class="diff-stat"> <span class="diff-stat-add">+{added}</span>{" "}<span class="diff-stat-del">−{removed}</span></span> : <span class="diff-stat dv-hint"> · View changes</span>}
        </span>
        <TimeAgo iso={entry.createdAt} />
        <Icon name={expanded ? "chevronDown" : "chevronRight"} size={14} class="diff-caret" />
      </button>
      <pre class="diff-box" hidden={!expanded} tabIndex={0} aria-label={`Description change by ${entry.actorName}`}>
        {operations.map((operation, index) => <span class={`diff-line ${operation.type}`} key={index}>{operation.type === "add" ? "+" : operation.type === "del" ? "−" : " "} {operation.line}{"\n"}</span>)}
        {/* A shortened view must say so: presenting a clipped diff as the whole
            change would misrepresent what the edit did. */}
        {bounded?.truncated === true ? <span class="diff-truncated muted">…diff truncated for display; open the item history for the full change.</span> : null}
      </pre>
    </li>
  );
}

const EMPTY_DIFF: readonly DiffOperation[] = [];

/**
 * History entries, newest first.
 *
 * The API returns history in chronological order, so the sort is explicit
 * rather than a bare `reverse()`: entries are ordered by `createdAt` descending
 * and ties are broken by id descending. An explicit comparator keeps the newest
 * entry first even if the server ever returns a partially ordered page, and
 * `reverse()` would silently depend on the input already being sorted.
 */
function newestFirst(entries: readonly DetailHistoryEntry[]): readonly DetailHistoryEntry[] {
  return [...entries].sort((left, right) => {
    const leftTime = Date.parse(left.createdAt);
    const rightTime = Date.parse(right.createdAt);
    if (Number.isFinite(leftTime) && Number.isFinite(rightTime) && leftTime !== rightTime) {
      return rightTime - leftTime;
    }
    return right.id - left.id;
  });
}

/** A before/after value in an expanded history row. */
function HistoryValue({ label, value }: { label: string; value: string | null }) {
  return <div class="dv-history-value"><span class="dv-hint">{label}</span><span class={value === null ? "dv-hint" : undefined}>{value ?? "—"}</span></div>;
}
