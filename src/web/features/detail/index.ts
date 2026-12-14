import { registerView } from "../../views/registerView";
import { DetailView } from "./DetailView";

registerView("detail", {
  kind: "component",
  title: "Item",
  href: "#/item",
  hidden: true,
  component: DetailView,
});
