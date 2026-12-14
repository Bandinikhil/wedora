import { useId, type ComponentProps, type ReactNode } from "react";

type FieldProps = {
  label: string;
  description?: string;
  error?: string;
};

type FieldFrameProps = FieldProps & {
  id: string;
  required?: boolean;
  children: ReactNode;
};

const fieldStyles =
  "focus-ring transition-state min-h-control w-full rounded-control border border-control-border bg-surface px-3 py-2 text-body-lg text-on-surface placeholder:text-on-surface-muted aria-[invalid=true]:border-error disabled:cursor-not-allowed disabled:border-outline disabled:bg-warm-surface";

function FieldFrame({
  id,
  label,
  description,
  error,
  required,
  children,
}: FieldFrameProps) {
  return (
    <div className="flex flex-col gap-gutter-xs">
      <label htmlFor={id} className="text-label-lg">
        {label}
        {required && (
          <span aria-hidden="true" className="font-normal text-on-surface-muted">
            {" (required)"}
          </span>
        )}
      </label>
      {children}
      {description && (
        <p id={`${id}-description`} className="text-body-sm text-on-surface-muted">
          {description}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-body-sm text-error">
          {error}
        </p>
      )}
    </div>
  );
}

function useFieldAttributes(
  { description, error }: Pick<FieldProps, "description" | "error">,
  {
    id,
    "aria-invalid": invalid,
    "aria-describedby": describedBy,
  }: Pick<ComponentProps<"input">, "id" | "aria-invalid" | "aria-describedby">,
) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return {
    id: fieldId,
    "aria-invalid": error ? true : invalid,
    "aria-describedby":
      [
        error && `${fieldId}-error`,
        description && `${fieldId}-description`,
        describedBy,
      ].filter(Boolean).join(" ") || undefined,
  };
}

type InputProps = ComponentProps<"input"> & FieldProps;

export function Input({
  label,
  description,
  error,
  className,
  ...props
}: InputProps) {
  const attributes = useFieldAttributes({ description, error }, props);
  return (
    <FieldFrame
      id={attributes.id}
      label={label}
      description={description}
      error={error}
      required={props.required}
    >
      <input
        {...props}
        {...attributes}
        className={`${fieldStyles} ${className ?? ""}`}
      />
    </FieldFrame>
  );
}

type TextareaProps = ComponentProps<"textarea"> & FieldProps;

export function Textarea({
  label,
  description,
  error,
  className,
  rows = 4,
  ...props
}: TextareaProps) {
  const attributes = useFieldAttributes({ description, error }, props);
  return (
    <FieldFrame
      id={attributes.id}
      label={label}
      description={description}
      error={error}
      required={props.required}
    >
      <textarea
        {...props}
        {...attributes}
        rows={rows}
        className={`${fieldStyles} resize-y ${className ?? ""}`}
      />
    </FieldFrame>
  );
}

type SelectProps = ComponentProps<"select"> & FieldProps;

export function Select({
  label,
  description,
  error,
  className,
  ...props
}: SelectProps) {
  const attributes = useFieldAttributes({ description, error }, props);
  return (
    <FieldFrame
      id={attributes.id}
      label={label}
      description={description}
      error={error}
      required={props.required}
    >
      <select
        {...props}
        {...attributes}
        className={`${fieldStyles} ${className ?? ""}`}
      />
    </FieldFrame>
  );
}
