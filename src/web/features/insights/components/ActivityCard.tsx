import { useState } from "preact/hooks";
import { absoluteTime } from "../../../lib/dates/absoluteTime";
import { relativeTime } from "../../../lib/dates/relativeTime";
import type { Participant } from "../../../lib/types";
import { Avatar } from "../../../ui/primitives/Avatar";
import { Button } from "../../../ui/primitives/Button";
import { Card } from "../../../ui/primitives/Card";
import { CardContent } from "../../../ui/primitives/CardContent";
import { CardDescription } from "../../../ui/primitives/CardDescription";
import { CardHeader } from "../../../ui/primitives/CardHeader";
import { CardTitle } from "../../../ui/primitives/CardTitle";
import { Icon } from "../../../ui/icons/Icon";
import type { IconName } from "../../../ui/icons/Icon";
import { StatusIcon } from "../../../ui/work/StatusIcon";
import { describeActivity } from "../data/describeActivity";
import type { ActivityEntry } from "../data/types";
import { MiniEmpty } from "./MiniEmpty";
const ACTIVITY_PREVIEW = 15;

const ACTIVITY_ICONS: Readonly<Record<string, IconName>> = {
  created: "plus",
  assignee: "user",
  edit: "pencil",
  date: "calendar",
  label: "tag",
  link: "link",
  move: "cornerDownRight",
  other: "activity",
};

export function ActivityCard({ entries, participants, year }: { entries: readonly ActivityEntry[]; participants: readonly Participant[]; year: number }) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? entries : entries.slice(0, ACTIVITY_PREVIEW);
  const now = Date.now();
  return (
    <Card class="insights-card insights-span-wide">
      <CardHeader>
        <CardTitle>Recent activity</CardTitle>
        <CardDescription>The latest changes across the board</CardDescription>
      </CardHeader>
      <CardContent class="insights-list-content">
        {entries.length === 0 ? (
          <MiniEmpty icon="activity" title="No activity yet" />
        ) : (
          <>
            <ol class="insights-activity">
              {visible.map((entry) => {
                const participant = participants.find((candidate) => candidate.id === entry.actorId);
                const sentence = describeActivity(entry, year);
                return (
                  <li key={entry.id}>
                    <span class="insights-activity-avatar">
                      <Avatar
                        name={entry.actorName}
                        kind={participant?.kind ?? "human"}
                        size="sm"
                        {...(participant !== undefined ? { color: participant.avatarColor } : {})}
                      />
                      <span class="insights-activity-glyph" aria-hidden="true">
                        {sentence.status !== undefined ? <StatusIcon status={sentence.status} size={11} /> : <Icon name={ACTIVITY_ICONS[sentence.kind] ?? "activity"} size={10} />}
                      </span>
                    </span>
                    <p class="insights-activity-text">
                      <strong>{entry.actorName}</strong> {sentence.action}{" "}
                      <a href={`#/item/${entry.itemId}`} aria-label={`#${entry.itemId} ${entry.itemTitle}`}>
                        <span class="insights-num id">#{entry.itemId}</span> {entry.itemTitle}
                      </a>
                      {sentence.detail !== null ? <> {sentence.detail}</> : null}
                    </p>
                    <time class="insights-activity-time" dateTime={entry.createdAt} title={absoluteTime(entry.createdAt)}>
                      {relativeTime(entry.createdAt, now)}
                    </time>
                  </li>
                );
              })}
            </ol>
            {entries.length > ACTIVITY_PREVIEW ? (
              <div class="insights-activity-more">
                <Button variant="ghost" size="sm" iconRight={expanded ? "chevronDown" : "chevronRight"} aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
                  {expanded ? "Show less" : `Show all ${entries.length}`}
                </Button>
              </div>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  );
}
