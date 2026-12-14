import { Badge } from "../../ui/primitives/Badge";
import { Button } from "../../ui/primitives/Button";
import { Textarea } from "../../ui/primitives/Textarea";

interface TemplateFieldProps {
  id: string;
  label: string;
  hint: string;
  value: string;
  defaultValue: string;
  rows: number;
  maxLength: number;
  disabled: boolean;
  onChange: (value: string) => void;
}

export function TemplateField({ id, label, hint, value, defaultValue, rows, maxLength, disabled, onChange }: TemplateFieldProps) {
  const isDefault = value.trim() === defaultValue.trim();
  return (
    <div class="compose-template-field">
      <div class="compose-template-field-header">
        <label for={id} class="ui-label">{label}</label>
        {isDefault ? <Badge variant="secondary">Default</Badge> : <Badge>Customized</Badge>}
        <span class="compose-footer-spacer" />
        <Button variant="ghost" size="sm" disabled={disabled || isDefault} onClick={() => { onChange(defaultValue); }}>Reset to default</Button>
      </div>
      <p class="compose-template-hint">{hint}</p>
      <Textarea id={id} class="compose-template-text" rows={rows} maxLength={maxLength} value={value} disabled={disabled} onInput={(event) => { onChange(event.currentTarget.value); }} />
    </div>
  );
}
