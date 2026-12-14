import type { ComponentProps } from "react";

type TableProps = ComponentProps<"table"> & {
  caption: string;
};

export function Table({ caption, className, children, ...props }: TableProps) {
  return (
    <div
      role="region"
      aria-label={caption}
      tabIndex={0}
      className="focus-ring overflow-x-auto rounded-md border border-outline bg-surface"
    >
      <table
        {...props}
        className={`w-full border-collapse text-left text-body-md [&_thead]:bg-warm-surface [&_tr:not(:last-child)]:border-b [&_tr:not(:last-child)]:border-outline [&_thead]:border-b [&_thead]:border-outline [&_th]:px-4 [&_th]:py-3 [&_td]:px-4 [&_td]:py-3 ${className ?? ""}`}
      >
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  );
}
