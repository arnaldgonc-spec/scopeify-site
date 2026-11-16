"use client";

import { useId, type ReactNode } from "react";

// Small labelled inputs shared by /settings and the report wizard.

interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "email" | "tel" | "url" | "number" | "date";
  step?: string;
  required?: boolean;
  placeholder?: string;
  hint?: string;
  autoComplete?: string;
}

export function Field({ label, value, onChange, type = "text", required, placeholder, hint, autoComplete, step }: FieldProps) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {required && <span className="required"> (required)</span>}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        required={required}
        placeholder={placeholder}
        autoComplete={autoComplete}
        inputMode={type === "number" ? "decimal" : undefined}
        step={step}
        onChange={(e) => onChange(e.target.value)}
      />
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

interface TextAreaProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  hint?: string;
}

export function TextArea({ label, value, onChange, rows = 4, hint }: TextAreaProps) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

interface ListEditorProps<T> {
  label: string;
  items: T[];
  onChange: (items: T[]) => void;
  newItem: () => T;
  renderItem: (item: T, update: (item: T) => void, index: number) => ReactNode;
  addLabel?: string;
  max?: number;
}

// An editable list: each row renders its own inputs; rows can be added, removed and moved.
export function ListEditor<T>({ label, items, onChange, newItem, renderItem, addLabel = "Add", max }: ListEditorProps<T>) {
  const replace = (index: number, item: T) => onChange(items.map((old, i) => (i === index ? item : old)));
  const move = (index: number, by: number) => {
    const target = index + by;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };
  return (
    <fieldset className="list-editor">
      <legend>{label}</legend>
      {items.map((item, index) => (
        <div className="list-row" key={index}>
          <div className="list-row-body">{renderItem(item, (updated) => replace(index, updated), index)}</div>
          <div className="list-row-actions">
            <button type="button" className="btn-icon" aria-label={`Move item ${index + 1} up`} disabled={index === 0} onClick={() => move(index, -1)}>
              ↑
            </button>
            <button
              type="button"
              className="btn-icon"
              aria-label={`Move item ${index + 1} down`}
              disabled={index === items.length - 1}
              onClick={() => move(index, 1)}
            >
              ↓
            </button>
            <button type="button" className="btn-icon" aria-label={`Remove item ${index + 1}`} onClick={() => onChange(items.filter((_, i) => i !== index))}>
              ×
            </button>
          </div>
        </div>
      ))}
      {(max === undefined || items.length < max) && (
        <button type="button" className="btn btn-ghost" onClick={() => onChange([...items, newItem()])}>
          + {addLabel}
        </button>
      )}
    </fieldset>
  );
}

interface SelectProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly (string | { value: string; label: string })[];
}

export function Select({ label, value, onChange, options }: SelectProps) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => {
          const opt = typeof o === "string" ? { value: o, label: o } : o;
          return (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          );
        })}
      </select>
    </div>
  );
}

export function Checkbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="checkbox">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {label}
    </label>
  );
}

// Dollars in the input, integer cents in the data. Empty means "no amount".
export function MoneyField({ label, cents, onChange }: { label: string; cents: number | undefined; onChange: (cents: number | undefined) => void }) {
  return (
    <Field
      label={label}
      type="number"
      step="0.01"
      value={cents === undefined ? "" : String(cents / 100)}
      onChange={(v) => {
        const n = Number(v);
        onChange(v.trim() === "" || !Number.isFinite(n) || n < 0 ? undefined : Math.round(n * 100));
      }}
    />
  );
}
