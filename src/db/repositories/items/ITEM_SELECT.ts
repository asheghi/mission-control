export const ITEM_SELECT =
  "SELECT items.*, p.name AS assignee_name, p.kind AS assignee_kind, " +
  "(SELECT COUNT(*) FROM comments c WHERE c.item_id = items.id) AS comment_count " +
  "FROM items LEFT JOIN participants p ON p.id = items.assignee_id";
