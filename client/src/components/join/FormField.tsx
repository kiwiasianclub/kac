import type { ReactNode } from "react";

type FormFieldProps = {
  name: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  full?: boolean;
  children: ReactNode;
};

export default function FormField({
  name,
  label,
  hint,
  error,
  required = true,
  full,
  children,
}: FormFieldProps) {
  return (
    <div
      className={`join-field${full ? " is-full" : ""}${error ? " has-error" : ""}`}
      data-field={name}
    >
      <label
        className="join-label"
        id={`join-${name}-label`}
        htmlFor={`join-${name}`}
      >
        {label}
        {required && <span className="join-required">required</span>}
      </label>
      {hint && <p className="join-hint">{hint}</p>}
      {children}
      {error && (
        <p className="join-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
