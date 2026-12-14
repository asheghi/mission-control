import type { JSX } from "preact";
import type { PopoverTriggerProps } from "../overlays/Popover";

export type TriggerRenderer = (props: PopoverTriggerProps) => JSX.Element;

export interface PickerProps<T> {
  value: T;
  onChange: (value: T) => void;
  trigger?: TriggerRenderer;
  disabled?: boolean;
  align?: "start" | "end" | "center";
}
