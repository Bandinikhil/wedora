import type { ComponentProps } from "react";

type CardProps = ComponentProps<"div"> & {
  padding?: "standard" | "compact";
};

export function Card({ padding = "standard", className, ...props }: CardProps) {
  return (
    <div
      {...props}
      className={`rounded-md border border-outline bg-surface p-gutter-md shadow-card ${padding === "standard" ? "sm:p-gutter-lg" : ""} ${className ?? ""}`}
    />
  );
}
