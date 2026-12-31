import { z } from "zod";

export const modules = {
  tasks: ["Tasks", "task", "checklist", "Keep track of deadlines and who’s taking care of each detail."],
  shopping: [
    "Shopping",
    "item",
    "shopping_bag",
    "Plan purchases, share the list and compare estimates with actual costs.",
  ],
  expenses: [
    "Budget & Expenses",
    "expense",
    "account_balance_wallet",
    "Track commitments, payments and what’s left to spend.",
  ],
  vendors: [
    "Vendors",
    "vendor",
    "storefront",
    "Compare quotes and keep every booking, payment and contract together.",
  ],
  documents: [
    "Documents",
    "document",
    "folder",
    "Keep receipts, contracts and bookings private to your wedding team.",
  ],
} as const;
export type PageKind = keyof typeof modules;
export const kinds = ["tasks", "shopping", "vendors", "expenses", "budgets", "documents"] as const;
export type Kind = (typeof kinds)[number];
export const taskStates = ["To do", "In progress", "Completed"] as const;
export const shoppingStates = ["To buy", "Partially purchased", "Purchased"] as const;
export const vendorStates = ["Shortlisted", "Contacted", "Booked", "Declined"] as const;
export const categories = [
  "Venue",
  "Catering",
  "Decor",
  "Photography",
  "Outfits",
  "Jewellery",
  "Beauty",
  "Music",
  "Gifts",
  "Travel",
  "Accommodation",
  "Stationery",
  "Other",
];
export const checklist = [
  "Shortlist venues and confirm dates",
  "Book the photographer",
  "Finalise the guest list",
  "Schedule outfit fittings",
  "Arrange accommodation for guests",
  "Send invitations",
  "Confirm the menu and headcount",
  "Plan transport for the family",
  "Collect outfits and accessories",
  "Reconfirm vendor timings",
  "Pack ceremony essentials",
  "Settle outstanding balances",
];
const ref = z.string().regex(/^[0-9a-f]{24}$/);
const optionalRef = z.union([ref, z.literal("")]).default("");
const text = z.string().trim().max(120).default("");
const name = z.string().trim().min(1, "Enter a name.").max(120);
const notes = z.string().trim().max(1000).default("");
const amount = z.int().nonnegative().max(1e12);
const date = z.union([z.iso.date(), z.literal("")]).default("");
const common = { name, notes, eventId: optionalRef };
export const planningSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    ...common,
    kind: z.literal("tasks"),
    assignee: optionalRef,
    due: date,
    priority: z.enum(["Low", "Medium", "High"]).default("Medium"),
    status: z.enum(taskStates).default("To do"),
  }),
  z.strictObject({
    ...common,
    kind: z.literal("shopping"),
    assignee: optionalRef,
    quantity: z.int().min(1).max(100000).default(1),
    category: text,
    estimated: amount.default(0),
    actual: amount.default(0),
    status: z.enum(shoppingStates).default("To buy"),
  }),
  z
    .strictObject({
      ...common,
      kind: z.literal("expenses"),
      category: name,
      amount: amount.positive(),
      paid: amount.default(0),
      paidBy: text,
      date,
      vendorId: optionalRef,
    })
    .refine((e) => e.paid <= e.amount, "Payment cannot exceed the expense amount."),
  z
    .strictObject({
      kind: z.literal("budgets"),
      amount: amount.positive(),
      category: z.union([z.literal(""), z.string().trim().min(1, "Enter a budget category.").max(120)]).default(""),
      eventId: optionalRef,
    })
    .refine((e) => !e.category || !e.eventId, "Choose a category or celebration."),
  z.strictObject({
    kind: z.literal("vendors"),
    name,
    category: name,
    notes,
    eventIds: z
      .array(ref)
      .max(200)
      .default([])
      .refine((ids) => new Set(ids).size === ids.length),
    quote: amount.default(0),
    contact: text,
    phone: z
      .string()
      .trim()
      .regex(/^[0-9+ ().-]{0,32}$/, "Check the phone number.")
      .default(""),
    email: z.union([z.email().max(254), z.literal("")]).default(""),
    website: z.union([z.url({ protocol: /^https?$/ }).max(800), z.literal("")]).default(""),
    address: z.string().trim().max(400).default(""),
    placeId: z
      .string()
      .regex(/^[a-zA-Z0-9_-]{0,300}$/)
      .default(""),
    status: z.enum(vendorStates).default("Shortlisted"),
  }),
  z.strictObject({
    ...common,
    kind: z.literal("documents"),
    category: z.enum(["Receipt", "Contract", "Booking", "Invoice", "Other"]),
    vendorId: optionalRef,
    expenseId: optionalRef,
  }),
]);
export type Item = z.infer<typeof planningSchema>;
export type Row = Item & { id: string; version: number };
export type OfKind<K extends Kind> = Extract<Row, { kind: K }>;
export function rowsOf<K extends Kind>(rows: Row[], kind: K) {
  return rows.filter((r): r is OfKind<K> => r.kind === kind);
}
export function money(value: number) {
  return (
    (value < 0 ? "−" : "") +
    "₹" +
    (Math.abs(value) / 100).toLocaleString("en-IN", {
      minimumFractionDigits: value % 100 ? 2 : 0,
      maximumFractionDigits: 2,
    })
  );
}
export const fileLimit = 3_000_000;
