// shadcn/ui primitives, ported to Preact. Same names, variants, and sizes as
// the React originals so the vocabulary carries over; styling lives in
// ui.css and reads only the semantic tokens in design-system/tokens.css.
import type { ComponentChildren, JSX, Ref } from "preact";
import { Icon, type IconName } from "./icons";

/** Join truthy class names. */
export function cn(...parts: (string | false | null | undefined)[]): string {
  return parts.filter((part) => typeof part === "string" && part.length > 0).join(" ");
}

// ------------------------------------------------------------------ Button

export type ButtonVariant = "default" | "secondary" | "outline" | "ghost" | "destructive" | "link";
export type ButtonSize = "default" | "sm" | "lg" | "icon" | "icon-sm";

type ButtonBaseProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  iconRight?: IconName;
  loading?: boolean;
  class?: string;
  children?: ComponentChildren;
};

export type ButtonProps = ButtonBaseProps & Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, "size" | "icon"> & {
  /** Preact core does not pass `ref` to function components, and the compat
      layer's ref forwarding would bundle all of preact/compat, so the element
      ref is an ordinary prop. */
  elementRef?: Ref<HTMLButtonElement>;
};

export function buttonClass(variant: ButtonVariant = "default", size: ButtonSize = "default", extra?: string): string {
  return cn("ui-btn", `ui-btn-${variant}`, `ui-btn-size-${size}`, extra);
}

export function Button(
  { variant = "default", size = "default", icon, iconRight, loading = false, class: className, children, type, disabled, elementRef, ...rest }: ButtonProps,
) {
  const iconSize = size === "sm" || size === "icon-sm" ? 14 : 16;
  return (
    <button
      ref={elementRef ?? null}
      type={type ?? "button"}
      class={buttonClass(variant, size, className)}
      disabled={Boolean(disabled) || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Icon name="loader" size={iconSize} class="ui-spin" /> : icon !== undefined ? <Icon name={icon} size={iconSize} /> : null}
      {children}
      {iconRight !== undefined ? <Icon name={iconRight} size={iconSize} /> : null}
    </button>
  );
}

export type LinkButtonProps = ButtonBaseProps & Omit<JSX.AnchorHTMLAttributes<HTMLAnchorElement>, "size" | "icon">;

/** A link that looks like a Button (shadcn's `asChild` pattern for anchors). */
export function LinkButton({ variant = "default", size = "default", icon, iconRight, class: className, children, ...rest }: LinkButtonProps) {
  const iconSize = size === "sm" || size === "icon-sm" ? 14 : 16;
  return (
    <a class={buttonClass(variant, size, className)} {...rest}>
      {icon !== undefined ? <Icon name={icon} size={iconSize} /> : null}
      {children}
      {iconRight !== undefined ? <Icon name={iconRight} size={iconSize} /> : null}
    </a>
  );
}

// ------------------------------------------------------------------- Badge

export type BadgeVariant = "default" | "secondary" | "outline" | "destructive";
export type BadgeTone = "neutral" | "info" | "success" | "warning" | "danger" | "violet";

export interface BadgeProps extends Omit<JSX.HTMLAttributes<HTMLSpanElement>, "icon"> {
  variant?: BadgeVariant;
  /** A soft tinted badge in a semantic hue; overrides the variant colours. */
  tone?: BadgeTone;
  icon?: IconName;
  class?: string;
}

export function Badge({ variant = "secondary", tone, icon, class: className, children, ...rest }: BadgeProps) {
  return (
    <span class={cn("ui-badge", `ui-badge-${variant}`, tone !== undefined && `ui-tone-${tone}`, className)} {...rest}>
      {icon !== undefined ? <Icon name={icon} size={12} /> : null}
      {children}
    </span>
  );
}

// -------------------------------------------------------------------- Card

type DivProps = JSX.HTMLAttributes<HTMLDivElement> & { class?: string };

export function Card({ class: className, ...rest }: DivProps) {
  return <div class={cn("ui-card", className)} {...rest} />;
}
export function CardHeader({ class: className, ...rest }: DivProps) {
  return <div class={cn("ui-card-header", className)} {...rest} />;
}
export function CardTitle({ class: className, ...rest }: JSX.HTMLAttributes<HTMLHeadingElement> & { class?: string }) {
  return <h3 class={cn("ui-card-title", className)} {...rest} />;
}
export function CardDescription({ class: className, ...rest }: JSX.HTMLAttributes<HTMLParagraphElement> & { class?: string }) {
  return <p class={cn("ui-card-description", className)} {...rest} />;
}
export function CardContent({ class: className, ...rest }: DivProps) {
  return <div class={cn("ui-card-content", className)} {...rest} />;
}
export function CardFooter({ class: className, ...rest }: DivProps) {
  return <div class={cn("ui-card-footer", className)} {...rest} />;
}

// ------------------------------------------------------------ Form controls

export function Input(
  { class: className, elementRef, ...rest }: JSX.InputHTMLAttributes<HTMLInputElement> & { class?: string; elementRef?: Ref<HTMLInputElement> },
) {
  return <input ref={elementRef ?? null} class={cn("ui-input", className)} {...rest} />;
}

export function Textarea(
  { class: className, elementRef, ...rest }: JSX.TextareaHTMLAttributes<HTMLTextAreaElement> & { class?: string; elementRef?: Ref<HTMLTextAreaElement> },
) {
  return <textarea ref={elementRef ?? null} class={cn("ui-textarea", className)} {...rest} />;
}

export function Label({ class: className, ...rest }: JSX.LabelHTMLAttributes<HTMLLabelElement> & { class?: string }) {
  return <label class={cn("ui-label", className)} {...rest} />;
}

/**
 * A native select dressed as shadcn's Select trigger. Native on purpose:
 * keyboard, screen-reader, and mobile behaviour come from the platform.
 */
export function NativeSelect(
  { class: className, children, elementRef, ...rest }: JSX.SelectHTMLAttributes<HTMLSelectElement> & { class?: string; elementRef?: Ref<HTMLSelectElement> },
) {
  return (
    <span class={cn("ui-select", className)}>
      <select ref={elementRef ?? null} {...rest}>{children}</select>
      <Icon name="chevronDown" size={14} class="ui-select-chevron" />
    </span>
  );
}

export function Checkbox({ class: className, ...rest }: Omit<JSX.InputHTMLAttributes<HTMLInputElement>, "type"> & { class?: string }) {
  return <input type="checkbox" class={cn("ui-checkbox", className)} {...rest} />;
}

// ------------------------------------------------------------- Small parts

export function Kbd({ children, class: className }: { children: ComponentChildren; class?: string }) {
  return <kbd class={cn("ui-kbd", className)}>{children}</kbd>;
}

export function Separator({ vertical = false, class: className }: { vertical?: boolean; class?: string }) {
  return <div role="separator" aria-orientation={vertical ? "vertical" : "horizontal"} class={cn("ui-separator", vertical && "ui-separator-vertical", className)} />;
}

export function Skeleton({ class: className, style }: { class?: string; style?: string }) {
  return <div class={cn("ui-skeleton", className)} style={style} aria-hidden="true" />;
}

export function Spinner({ size = 16, label = "Loading" }: { size?: number; label?: string }) {
  return (
    <span class="ui-spinner" role="status">
      <Icon name="loader" size={size} class="ui-spin" />
      <span class="sr-only">{label}</span>
    </span>
  );
}

export interface EmptyStateProps {
  icon?: IconName;
  title: string;
  description?: ComponentChildren;
  action?: ComponentChildren;
  class?: string;
}

export function EmptyState({ icon = "inbox", title, description, action, class: className }: EmptyStateProps) {
  return (
    <div class={cn("ui-empty", className)}>
      <span class="ui-empty-icon"><Icon name={icon} size={20} /></span>
      <p class="ui-empty-title">{title}</p>
      {description !== undefined ? <p class="ui-empty-description">{description}</p> : null}
      {action !== undefined ? <div class="ui-empty-action">{action}</div> : null}
    </div>
  );
}

// ------------------------------------------------------------------ Avatar

export interface AvatarProps {
  name: string;
  kind?: "human" | "agent";
  color?: string;
  size?: "xs" | "sm" | "md" | "lg";
  class?: string;
  title?: string;
}

/** Initials avatar; agents get a small bot glyph so the kind reads without colour. */
export function Avatar({ name, kind = "human", color, size = "sm", class: className, title }: AvatarProps) {
  const initials = name.replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase() || "?";
  return (
    <span
      class={cn("ui-avatar", `ui-avatar-${size}`, kind === "agent" && "ui-avatar-agent", className)}
      style={color !== undefined ? `--avatar-bg:${color}` : undefined}
      title={title ?? `${name}${kind === "agent" ? " (agent)" : ""}`}
      aria-hidden="true"
    >
      {kind === "agent" ? <Icon name="bot" size={size === "xs" ? 10 : size === "lg" ? 18 : 12} /> : initials}
    </span>
  );
}

// -------------------------------------------------------------------- Tabs

export interface TabItem<T extends string> {
  readonly value: T;
  readonly label: ComponentChildren;
  readonly count?: number;
}

export interface TabsListProps<T extends string> {
  items: readonly TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  idPrefix?: string;
  class?: string;
}

/** shadcn TabsList/TabsTrigger with roving arrow-key focus. */
export function TabsList<T extends string>({ items, value, onChange, label, idPrefix = "tab", class: className }: TabsListProps<T>) {
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const index = items.findIndex((item) => item.value === value);
    const next = items[(index + (event.key === "ArrowRight" ? 1 : -1) + items.length) % items.length];
    if (next === undefined) return;
    onChange(next.value);
    const target = (event.currentTarget as HTMLElement).querySelector<HTMLElement>(`[data-value="${next.value}"]`);
    target?.focus();
  };
  return (
    <div class={cn("ui-tabs-list", className)} role="tablist" aria-label={label} onKeyDown={onKeyDown}>
      {items.map((item, index) => (
        <button
          key={item.value}
          type="button"
          role="tab"
          id={`${idPrefix}-${index}`}
          data-value={item.value}
          aria-selected={item.value === value}
          tabIndex={item.value === value ? 0 : -1}
          class="ui-tabs-trigger"
          onClick={() => onChange(item.value)}
        >
          {item.label}
          {item.count !== undefined ? <span class="ui-tabs-count">{item.count}</span> : null}
        </button>
      ))}
    </div>
  );
}
