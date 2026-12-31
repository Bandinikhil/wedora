import { useState } from "react";
import { Button } from "@/components/ui/button";
import { money, rowsOf } from "@/lib/planning";
import { box, eventName, title, type Context, type Draft } from "./common";

export function Stats({ items }: { items: [string, string | number][] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {items.map(([label, value], index) => (
        <div
          key={label}
          className={
            "min-w-0 rounded-lg p-4 sm:p-5 " +
            ["bg-sage-tint", "bg-champagne", "bg-lavender-mist", "bg-rose-tint"][index]
          }
        >
          <dt className="text-label-lg">{label}</dt>
          <dd className="mt-1 text-xl font-semibold tracking-tight tabular-nums lg:text-2xl">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
export function Overview({ ctx, edit }: { ctx: Context; edit: (d: Draft) => void }) {
  const { tasks: t, shopping: s, vendors: v, finance: f, documents } = ctx.summary;
  const [group, set] = useState<"category" | "eventId">("category");
  const [open, expand] = useState(false);
  const admin = ctx.wedding.role === "admin";
  if (ctx.kind === "tasks")
    return (
      <Stats
        items={[
          ["All tasks", t.total],
          ["To do", rowsOf(ctx.rows, "tasks").filter((r) => r.status === "To do").length],
          ["Overdue", t.overdue],
          ["Completed", t.total - t.open],
        ]}
      />
    );
  if (ctx.kind === "shopping")
    return (
      <Stats
        items={[
          ["Items", s.total],
          ["Purchased", s.bought],
          ["Estimated", money(s.estimate)],
          ["Actual", money(s.actual)],
        ]}
      />
    );
  if (ctx.kind === "vendors")
    return (
      <Stats
        items={[
          ["All vendors", v.total],
          ["Booked", v.booked],
          ["Booked quotes", money(v.quoted)],
          ["Paid to vendors", money(v.paid)],
        ]}
      />
    );
  if (ctx.kind === "documents")
    return (
      <p className="rounded-md bg-sage-tint p-4">
        {documents} private PDF{documents !== 1 && "s"} · Shared with active wedding members only
      </p>
    );
  const budgets = rowsOf(ctx.rows, "budgets");
  const overall = budgets.find((b) => !b.category && !b.eventId);
  return (
    <>
      <Stats
        items={[
          ["Wedding budget", f.overall === null ? "Unset" : money(f.overall)],
          ["Committed", money(f.total)],
          ["Paid", money(f.paid)],
          ["Still to pay", money(f.due)],
        ]}
      />
      <section className={box + " space-y-4"}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className={title}>
              {f.remaining === null
                ? "Set your spending limits"
                : money(Math.abs(f.remaining)) + (f.remaining < 0 ? " over budget" : " remaining")}
            </h2>
            <p className="text-body-sm text-on-surface-muted">
              We subtract the full cost of each expense, including unpaid amounts. Record purchases and
              bookings as expenses to count them here.
            </p>
          </div>
          {admin && (
            <div className="flex flex-wrap gap-2">
              {overall && (
                <Button variant="secondary" onClick={() => edit({ kind: "budgets", row: overall })}>
                  Edit budget
                </Button>
              )}
              <Button variant="secondary" onClick={() => edit({ kind: "budgets" })}>
                {overall ? "Add limit" : "Set budget"}
              </Button>
            </div>
          )}
        </div>
        {f.overall !== null && <Bar value={f.total} limit={f.overall} />}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline pt-3">
          <h3 className="text-title-md">Spending breakdown</h3>
          <div className="flex rounded-control bg-canvas p-1">
            {(["category", "eventId"] as const).map((g) => (
              <button
                key={g}
                className="focus-ring min-h-10 cursor-pointer rounded-control px-3 text-label-lg aria-pressed:bg-sage-tint"
                aria-pressed={group === g}
                onClick={() => set(g)}
              >
                {g === "category" ? "Category" : "Celebration"}
              </button>
            ))}
          </div>
        </div>
        {!f[group].length && (
          <p className="text-on-surface-muted">Add a limit or an expense to see how spending is split.</p>
        )}
        {f[group].slice(0, open ? undefined : 4).map((b) => {
          const budget = budgets.find((row) => row[group] && row[group] === b.label);
          return (
            <div key={b.label} className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-x-3">
                <span>
                  {group === "category" ? b.label : b.label ? eventName(ctx, b.label) : "Whole wedding"}
                </span>
                <span className="tabular-nums">
                  {money(b.total)} {b.limit !== null ? " / " + money(b.limit) : " · no limit"}
                  {admin && budget && (
                    <button
                      className="focus-ring ml-3 min-h-10 cursor-pointer text-primary underline"
                      aria-label={"Edit " + (budget.category || eventName(ctx, budget.eventId)) + " budget"}
                      onClick={() => edit({ kind: "budgets", row: budget })}
                    >
                      Edit
                    </button>
                  )}
                </span>
              </div>
              <Bar value={b.total} limit={b.limit ?? Math.max(f.total, 1)} />
              {b.limit !== null && b.total > b.limit && (
                <p className="text-body-sm text-error">{money(b.total - b.limit)} over limit</p>
              )}
            </div>
          );
        })}
        {f[group].length > 4 && (
          <Button variant="ghost" onClick={() => expand(!open)}>
            {open ? "Show less" : "Show all"}
          </Button>
        )}
      </section>
    </>
  );
}
function Bar({ value, limit }: { value: number; limit: number }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-warm-surface">
      <div
        className={"h-full rounded-full " + (value > limit ? "bg-error" : "bg-primary")}
        style={{ width: Math.min((value / limit) * 100, 100) + "%" }}
      />
    </div>
  );
}
