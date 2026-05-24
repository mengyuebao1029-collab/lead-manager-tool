import type { ReactNode, SelectHTMLAttributes, InputHTMLAttributes, TextareaHTMLAttributes } from 'react';

type Span = 1 | 2;

export function UiField({
  label,
  hint,
  required,
  span = 1,
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  span?: Span;
  children: ReactNode;
}) {
  return (
    <div className={`ui-field${span === 2 ? ' ui-field-span-2' : ''}`}>
      <span className="ui-field-label">
        {label}
        {required && <em className="ui-required">*</em>}
      </span>
      {hint && <span className="ui-field-hint">{hint}</span>}
      {children}
    </div>
  );
}

export function UiInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input className="ui-control" {...props} />;
}

export function UiSelect(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="ui-select-wrap">
      <select className="ui-control ui-select" {...props} />
    </div>
  );
}

export function UiTextarea({
  rich,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { rich?: boolean }) {
  return (
    <div className={`ui-textarea-wrap${rich ? ' ui-textarea-rich' : ''}`}>
      {rich && <div className="ui-textarea-toolbar">多行文本 · 支持条目与链接说明</div>}
      <textarea className="ui-control ui-textarea" {...props} />
    </div>
  );
}

export function HubFilterSelect({
  value,
  onChange,
  children,
  'aria-label': ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  children: ReactNode;
  'aria-label'?: string;
}) {
  return (
    <div className="hub-filter-select">
      <select
        value={value}
        aria-label={ariaLabel}
        onChange={(e) => onChange(e.target.value)}
      >
        {children}
      </select>
    </div>
  );
}
