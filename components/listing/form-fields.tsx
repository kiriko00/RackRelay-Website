import type { ReactNode } from "react";
import { FieldInfo } from "./field-info";

export const secondaryButton = "button button-secondary";
export const primaryButton = "button button-primary";
const inputStyle = "control w-full text-foreground placeholder:text-muted-foreground";

interface FieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string;
  required?: boolean;
  placeholder?: string;
  type?: "text" | "number";
  options?: readonly string[];
  multiline?: boolean;
  min?: string;
  step?: string;
  info?: string;
  labelIcon?: ReactNode;
}

export function Field({ id, label, value, onChange, hint, error, required, placeholder, type = "text", options, multiline, min, step, info, labelIcon }: FieldProps) {
  const common = {
    id, value, required,
    "aria-invalid": !!error,
    "aria-describedby": error || hint ? `${id}-help` : undefined,
    className: `${inputStyle} ${multiline ? "min-h-28 py-2" : "h-10 py-0"} ${error ? "border-red-400" : "border-border"}`,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => onChange(event.target.value),
  };
  return (
    <div className="min-w-0 space-y-1.5">
      <div className="field-label flex min-h-9 items-center gap-1">
        {labelIcon}
        <label htmlFor={id} className="text-sm font-medium">{label}{required ? <span aria-hidden="true" className="ml-1 text-red-600">*</span> : null}</label>
        {info ? <FieldInfo id={id} label={label} content={info} /> : null}
      </div>
      {options ? (
        <select {...common}><option value="">Select {label.toLowerCase()}</option>{options.map(option => <option key={option} value={option}>{option}</option>)}</select>
      ) : multiline ? <textarea {...common} rows={4} placeholder={placeholder} /> : <input {...common} type={type} min={min} step={step} placeholder={placeholder} />}
      {error || hint ? <p id={`${id}-help`} className={`text-xs leading-5 ${error ? "text-red-700" : "text-muted-foreground"}`}>{error || hint}</p> : null}
    </div>
  );
}

export function FormSection({ title, description, children, required }: { title: string; description?: string; children: ReactNode; required?: boolean }) {
  return <section className="form-section space-y-5"><div className="form-section-heading"><h2 className="text-base font-semibold">{title}{required ? <span className="ml-1 text-red-600">*</span> : null}</h2>{description ? <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p> : null}</div>{children}</section>;
}
