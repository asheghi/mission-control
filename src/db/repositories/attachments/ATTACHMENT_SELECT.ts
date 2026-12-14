import { ATTACHMENT_COLUMNS } from "./ATTACHMENT_COLUMNS";

export const ATTACHMENT_SELECT =
  `SELECT ${ATTACHMENT_COLUMNS}, p.name AS created_by_name, p.kind AS created_by_kind FROM attachments a ` +
  "JOIN participants p ON p.id = a.created_by";
