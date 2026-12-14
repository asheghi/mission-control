import { registerView } from "../../views/registerView";
import { InsightsView } from "./InsightsView";

registerView("insights", {
  kind: "component",
  title: "Insights",
  href: "#/insights",
  component: InsightsView,
});

export { InsightsView } from "./InsightsView";
