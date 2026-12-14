import type { ComponentProps } from "react";

const buttonStyles =
  "focus-ring transition-state inline-flex min-h-control items-center justify-center gap-2 rounded-control border text-label-lg enabled:cursor-pointer disabled:cursor-not-allowed disabled:border-outline disabled:bg-warm-surface disabled:text-on-surface-muted";

const buttonVariants = {
  primary: "border-transparent bg-primary text-on-primary not-disabled:hover:bg-primary-hover",
  secondary: "border-control-border bg-surface text-on-surface not-disabled:hover:bg-warm-surface",
  ghost: "border-transparent text-primary not-disabled:hover:bg-sage-tint",
  destructive: "border-transparent bg-error text-on-error not-disabled:hover:opacity-90",
};

type ButtonProps = ComponentProps<"button"> & {
  variant?: keyof typeof buttonVariants;
};

export function Button({
  variant = "primary",
  type = "button",
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={`${buttonStyles} px-5 py-2.5 ${buttonVariants[variant]} ${className ?? ""}`}
    />
  );
}

type ButtonLinkProps = ComponentProps<"a"> & {
  href: string;
  variant?: keyof typeof buttonVariants;
};

export function ButtonLink({
  variant = "primary",
  className,
  ...props
}: ButtonLinkProps) {
  return (
    <a
      {...props}
      className={`${buttonStyles} px-5 py-2.5 ${buttonVariants[variant]} ${className ?? ""}`}
    />
  );
}

type IconButtonProps = Omit<ButtonProps, "aria-label"> & {
  "aria-label": string;
};

export function IconButton({
  variant = "secondary",
  type = "button",
  className,
  children,
  ...props
}: IconButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={`${buttonStyles} min-w-control p-2.5 ${buttonVariants[variant]} ${className ?? ""}`}
    >
      <span aria-hidden="true" className="inline-flex items-center justify-center">
        {children}
      </span>
    </button>
  );
}
