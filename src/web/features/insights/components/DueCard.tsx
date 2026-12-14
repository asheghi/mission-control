import type { Participant, WorkItem } from "../../../lib/types";
import { Avatar } from "../../../ui/primitives/Avatar";
import { Badge } from "../../../ui/primitives/Badge";
import { Card } from "../../../ui/primitives/Card";
import { CardContent } from "../../../ui/primitives/CardContent";
import { CardDescription } from "../../../ui/primitives/CardDescription";
import { CardHeader } from "../../../ui/primitives/CardHeader";
import { CardTitle } from "../../../ui/primitives/CardTitle";
import { DueBadge } from "../../../ui/work/DueBadge";
import { Icon } from "../../../ui/icons/Icon";
import type { IconName } from "../../../ui/icons/Icon";
import { StatusIcon } from "../../../ui/work/StatusIcon";
import { MiniEmpty } from "./MiniEmpty";
interface DueCardProps {
  title: string;
  description: string;
  items: readonly WorkItem[];
  total: number;
  href?: string;
  emptyTitle: string;
  emptyIcon: IconName;
  participants: readonly Participant[];
}

export function DueCard({ title, description, items, total, href, emptyTitle, emptyIcon, participants }: DueCardProps) {
  return (
    <Card class="insights-card">
      <CardHeader class="insights-card-header-row">
        <div>
          <CardTitle>{title} {total > 0 ? <Badge tone={title === "Overdue" ? "danger" : "warning"} class="insights-count">{total}</Badge> : null}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        {total > 0 && href !== undefined ? <a class="insights-viewall" href={href}>View all<Icon name="arrowRight" size={13} /></a> : null}
      </CardHeader>
      <CardContent class="insights-list-content">
        {items.length === 0 ? (
          <MiniEmpty icon={emptyIcon} title={emptyTitle} />
        ) : (
          <ul class="insights-items">
            {items.slice(0, 6).map((item) => {
              const color = item.assignee !== null ? participants.find((participant) => participant.id === item.assignee?.id)?.avatarColor : undefined;
              return (
                <li key={item.id}>
                  <StatusIcon status={item.status} />
                  <span class="insights-num id">#{item.id}</span>
                  <a class="title" href={`#/item/${item.id}`}>{item.title}</a>
                  {item.assignee !== null ? (
                    <Avatar name={item.assignee.name} kind={item.assignee.kind} size="xs" {...(color !== undefined ? { color } : {})} />
                  ) : (
                    <span class="ui-avatar ui-avatar-xs ui-avatar-empty" title="Unassigned"><Icon name="user" size={10} /></span>
                  )}
                  {item.dueDate !== null ? <DueBadge date={item.dueDate} compact /> : null}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
