import type { JSX } from "preact";
import { useCallback, useState } from "preact/hooks";
import { Button } from "../primitives/Button";
import { Dialog } from "./Dialog";

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  destructive?: boolean;
}

/** An AlertDialog driven by a promise: `if (await confirm({...})) …`. */
export function useConfirm(): [(options: ConfirmOptions) => Promise<boolean>, JSX.Element] {
  const [state, setState] = useState<(ConfirmOptions & { resolve: (value: boolean) => void }) | null>(null);
  const confirm = useCallback((options: ConfirmOptions) => new Promise<boolean>((resolve) => setState({ ...options, resolve })), []);
  const settle = (value: boolean): void => {
    state?.resolve(value);
    setState(null);
  };
  const element = (
    <Dialog
      open={state !== null}
      onOpenChange={(open) => { if (!open) settle(false); }}
      title={state?.title ?? ""}
      {...(state?.description !== undefined ? { description: state.description } : {})}
      size="sm"
      hideClose
      initialFocus="[data-confirm]"
      footer={
        <>
          <Button variant="outline" onClick={() => settle(false)}>Cancel</Button>
          <Button data-confirm variant={state?.destructive ? "destructive" : "default"} onClick={() => settle(true)}>
            {state?.confirmLabel ?? "Confirm"}
          </Button>
        </>
      }
    />
  );
  return [confirm, element];
}
