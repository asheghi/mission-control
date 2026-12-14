import { Dialog } from "../ui/overlays/Dialog";
import { Kbd } from "../ui/primitives/Kbd";
import { SHORTCUT_GROUPS } from "./shortcutGroups";

export function ShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Keyboard shortcuts" size="md">
      <div class="shortcut-groups">
        {SHORTCUT_GROUPS.map((group) => (
          <section key={group.title}>
            <h3>{group.title}</h3>
            <dl>
              {group.keys.map(([keys, description]) => (
                <div key={keys} class="shortcut-row">
                  <dt>{description}</dt>
                  <dd>{keys.split("  or  ").map((alt, index) => (
                    <span key={alt}>{index > 0 ? <span class="muted"> or </span> : null}{alt.split(" ").filter((k) => k !== "then").map((k) => <Kbd key={k}>{k}</Kbd>)}</span>
                  ))}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Dialog>
  );
}
