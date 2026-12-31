import "server-only";
import { rowsOf, type Row } from "@/lib/planning";
import { normalizeName } from "@/lib/wedding";

export function summarize(rows: Row[], today: string) {
  const tasks = rowsOf(rows, "tasks");
  const open = tasks.filter((t) => t.status !== "Completed");
  const shopping = rowsOf(rows, "shopping");
  const expenses = rowsOf(rows, "expenses");
  const vendors = rowsOf(rows, "vendors");
  const balances = Object.fromEntries(vendors.map((v) => [v.id, { total: 0, paid: 0, balance: v.quote }]));
  let vendorPayments = 0;
  for (const expense of expenses) {
    const account = balances[expense.vendorId];
    if (!account) continue;
    account.total += expense.amount;
    account.paid += expense.paid;
    vendorPayments += expense.paid;
  }
  for (const vendor of vendors) {
    const account = balances[vendor.id];
    account.balance = Math.max(account.total, vendor.quote) - account.paid;
  }
  const budgets = rowsOf(rows, "budgets");
  const overall = budgets.find((b) => !b.eventId && !b.category)?.amount ?? null;
  const total = expenses.reduce((n, e) => n + e.amount, 0);
  const paid = expenses.reduce((n, e) => n + e.paid, 0);
  const breakdown = (group: "category" | "eventId") => {
    const buckets = new Map<string, { label: string; limit: number | null; total: number; paid: number }>();
    for (const row of [...budgets, ...expenses]) {
      const label = row[group];
      if (row.kind === "budgets" && !label) continue;
      const key = normalizeName(label);
      const bucket = buckets.get(key) ?? { label, limit: null, total: 0, paid: 0 };
      if (row.kind === "budgets") bucket.limit = row.amount;
      else {
        bucket.total += row.amount;
        bucket.paid += row.paid;
      }
      buckets.set(key, bucket);
    }
    return Array.from(buckets.values()).sort((a, b) => b.total - a.total);
  };
  return {
    tasks: {
      total: tasks.length,
      open: open.length,
      overdue: open.filter((t) => t.due && t.due < today).length,
      next: open.sort((a, b) => (a.due || "z").localeCompare(b.due || "z"))[0]?.name ?? "",
    },
    shopping: {
      total: shopping.length,
      bought: shopping.filter((s) => s.status === "Purchased").length,
      estimate: shopping.reduce((n, s) => n + s.estimated, 0),
      actual: shopping.reduce((n, s) => n + s.actual, 0),
    },
    vendors: {
      total: vendors.length,
      paid: vendorPayments,
      balances,
      booked: vendors.filter((v) => v.status === "Booked").length,
      quoted: vendors.filter((v) => v.status === "Booked").reduce((n, v) => n + v.quote, 0),
    },
    finance: {
      overall,
      total,
      paid,
      remaining: overall === null ? null : overall - total,
      due: total - paid,
      category: breakdown("category"),
      eventId: breakdown("eventId"),
    },
    documents: rowsOf(rows, "documents").length,
  };
}
