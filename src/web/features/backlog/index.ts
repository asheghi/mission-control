import { registerView } from "../../views/registerView";
import { BacklogView } from "./BacklogView";

registerView("backlog", {
  kind: "component",
  title: "Backlog",
  href: "#/backlog",
  component: BacklogView,
});
