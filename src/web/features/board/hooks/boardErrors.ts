export const BOARD_ERRORS = {
  load: "Could not load the board. Please try again.",
  add: "Could not add the item. Please try again.",
  move: "Could not move the item. Its previous status was restored.",
  partialAdd: "The item was added, but moving it to the requested column could not be confirmed.",
} as const;
