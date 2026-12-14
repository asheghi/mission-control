import { useEffect, useState } from "preact/hooks";
import { Icon } from "../icons/Icon";
import { Button } from "../primitives/Button";
import { cn } from "../primitives/cn";
import { toastStore } from "./toastStore";

export function Toaster() {
  const [visible, setVisible] = useState(toastStore.current());
  useEffect(() => toastStore.subscribe(setVisible), []);
  return (
    <section class="ui-toaster" aria-label="Notifications" aria-live="polite">
      {visible.map((entry) => (
        <div key={entry.id} class={cn("ui-toast", `ui-toast-${entry.variant ?? "default"}`)} role={entry.variant === "error" ? "alert" : "status"}>
          {entry.variant === "success" ? <Icon name="check" size={16} class="ui-toast-icon" /> : null}
          {entry.variant === "error" ? <Icon name="alert" size={16} class="ui-toast-icon" /> : null}
          <div class="ui-toast-text">
            <p class="ui-toast-title">{entry.title}</p>
            {entry.description !== undefined ? <p class="ui-toast-description">{entry.description}</p> : null}
          </div>
          {entry.action !== undefined ? (
            <Button size="sm" variant="outline" onClick={() => { entry.action?.onClick(); toastStore.dismiss(entry.id); }}>{entry.action.label}</Button>
          ) : null}
          <button type="button" class="ui-toast-close" aria-label="Dismiss" onClick={() => { toastStore.dismiss(entry.id); }}>
            <Icon name="x" size={14} />
          </button>
        </div>
      ))}
    </section>
  );
}
