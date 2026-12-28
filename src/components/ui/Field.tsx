import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { sentenceCase } from "@/lib/text";

const CONTROL =
  "mt-1.5 block w-full min-h-11 rounded-lg border border-control bg-surface px-3 py-2 text-base font-normal placeholder:text-muted sm:text-sm";

interface LabelProps {
  label: string;
  /** Shown for fields that may stay empty. */
  isOptional?: boolean;
}

function Label({ label, isOptional, children }: LabelProps & { children: ReactNode }) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      {isOptional && <span className="font-normal text-muted"> (optional)</span>}
      {children}
    </label>
  );
}

export function TextField({ label, isOptional, ...props }: LabelProps & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Label label={label} isOptional={isOptional}>
      <input className={CONTROL} {...props} />
    </Label>
  );
}

export function TextArea({ label, isOptional, ...props }: LabelProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <Label label={label} isOptional={isOptional}>
      <textarea rows={3} className={CONTROL} {...props} />
    </Label>
  );
}

interface SelectFieldProps extends LabelProps, SelectHTMLAttributes<HTMLSelectElement> {
  options: readonly string[];
}

export function SelectField({ label, isOptional, options, ...props }: SelectFieldProps) {
  return (
    <Label label={label} isOptional={isOptional}>
      <select className={CONTROL} {...props}>
        {options.map((option) => (
          <option key={option} value={option}>
            {sentenceCase(option)}
          </option>
        ))}
      </select>
    </Label>
  );
}
