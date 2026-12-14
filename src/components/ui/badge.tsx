import type { ComponentProps } from "react";

const badgeTones = {
  neutral: "bg-warm-surface text-on-surface",
  success: "bg-sage-tint text-primary",
  warning: "bg-warning-container text-warning",
  error: "bg-error-container text-error",
  sage: "bg-sage-tint text-on-surface",
  rose: "bg-rose-tint text-on-surface",
  lavender: "bg-lavender-mist text-on-surface",
  champagne: "bg-champagne text-on-surface",
};

type BadgeProps = ComponentProps<"span"> & {
  tone?: keyof typeof badgeTones;
};

export function Badge({ tone = "neutral", className, ...props }: BadgeProps) {
  return (
    <span
      {...props}
      className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-label-md tabular-nums ${badgeTones[tone]} ${className ?? ""}`}
    />
  );
}
