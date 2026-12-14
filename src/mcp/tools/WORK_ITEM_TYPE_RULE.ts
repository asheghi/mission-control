import { WORK_ITEM_TYPE_VALUES } from "./WORK_ITEM_TYPE_VALUES";

export const WORK_ITEM_TYPE_RULE =
  `Lowercase snake-case type: ${WORK_ITEM_TYPE_VALUES}. A Task must always have a parent, ` +
  "so type \"task\" is rejected without parentId; any type may parent any other type.";
