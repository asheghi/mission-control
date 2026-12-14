export const SHORTCUT_GROUPS: readonly { title: string; keys: readonly [string, string][] }[] = [
  { title: "Global", keys: [["Ctrl K  or  /", "Open the command palette"], ["C", "Create a work item"], ["A", "Compose work items with AI"], ["?", "Show keyboard shortcuts"], ["Esc", "Close a dialog or menu"]] },
  { title: "Navigation", keys: [["G then B", "Backlog"], ["G then K", "Board"], ["G then L", "All work"], ["G then M", "My work"], ["G then I", "Insights"]] },
  { title: "Forms", keys: [["Ctrl Enter", "Submit (new item, comment)"], ["↑ ↓ Enter", "Choose in any picker"]] },
];
