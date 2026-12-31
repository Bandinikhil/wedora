"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/field";
import { Dialog } from "@/features/weddings/dialog";
import { useRequest } from "@/features/weddings/client";
import { Feedback } from "@/features/weddings/shared";
import {
  categories,
  checklist,
  fileLimit,
  modules,
  planningSchema,
  rowsOf,
  shoppingStates,
  taskStates,
  vendorStates,
  type Item,
} from "@/lib/planning";
import { eventName, type Context, type Draft } from "./common";

type Props = {
  ctx: Context;
  draft: Draft;
  close: (message?: string, deleted?: boolean, created?: Item) => void;
};
const amountFields = ["amount", "quote", "estimated", "actual", "paid"];
function Amount({
  name,
  label,
  value,
  required = false,
}: {
  name: string;
  label: string;
  value?: number;
  required?: boolean;
}) {
  return (
    <Input
      type="number"
      inputMode="decimal"
      min={required ? "0.01" : "0"}
      step="0.01"
      max={10000000000}
      label={label + " (₹)"}
      name={name}
      placeholder="0"
      defaultValue={value ? value / 100 : ""}
      required={required}
    />
  );
}
function readPdf(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
export function Editor({ ctx, draft, close }: Props) {
  const { kind, row } = draft;
  const { events, members, rows, wedding } = ctx;
  const { run, pending, error, setError, saveOnce } = useRequest();
  const [reading, setReading] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [confirm, setConfirm] = useState<"delete" | "discard" | null>(null);
  const [scope, setScope] = useState(
    row?.kind === "budgets"
      ? row.category
        ? "Category"
        : row.eventId
          ? "Celebration"
          : "Overall"
      : ctx.summary.finance.overall === null
        ? "Overall"
        : "Category",
  );
  const label = kind === "budgets" ? "budget" : modules[kind][1];
  const action = (row ? "Edit " : "Add ") + label;
  const busy = pending || reading;
  const dismiss = () => (confirm ? setConfirm(null) : dirty ? setConfirm("discard") : close());
  const current = row && "eventId" in row ? row.eventId : (draft.eventId ?? "");
  const assignee = row && "assignee" in row ? row.assignee : "";
  const vendorId = row && "vendorId" in row ? row.vendorId : (draft.vendorId ?? "");
  const vendor = rowsOf(rows, "vendors").find((v) => v.id === vendorId);
  const category = row && "category" in row ? row.category : (draft.category ?? vendor?.category);
  const task = row?.kind === "tasks" ? row : null;
  const shop = row?.kind === "shopping" ? row : null;
  const expense = row?.kind === "expenses" ? row : null;
  const company = row?.kind === "vendors" ? row : null;
  const document = row?.kind === "documents" ? row : null;
  const budget = row?.kind === "budgets" ? row : null;
  const categoryOptions = Array.from(
    new Set([
      ...categories,
      ...rows.flatMap((r) => (r.kind !== "documents" && "category" in r && r.category ? [r.category] : [])),
    ]),
  );
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || confirm) return;
    const form = new FormData(e.currentTarget);
    const input: Record<string, unknown> = Object.fromEntries(form);
    const file = input.pdf;
    delete input.pdf;
    if (kind === "vendors") {
      input.eventIds = form.getAll("eventIds");
      input.placeId = company?.placeId ?? draft.placeId ?? "";
    }
    if (kind === "budgets") {
      if (scope === "Category" && !String(input.category ?? "").trim()) {
        setError("Enter a budget category.");
        return;
      }
      input.category ??= "";
      input.eventId ??= "";
    }
    for (const key of amountFields) if (key in input) input[key] = Math.round(Number(input[key]) * 100);
    if (kind === "shopping") input.quantity = Number(input.quantity);
    const result = planningSchema.safeParse({ ...input, kind });
    if (!result.success) {
      setError(result.error.issues[0].message);
      return;
    }
    if (file instanceof File) {
      if (!file.size || file.size > fileLimit || file.type !== "application/pdf") {
        setError("Choose a PDF up to 3 MB.");
        return;
      }
      setReading(true);
      try {
        input.pdf = await readPdf(file);
      } catch {
        setError("Couldn’t read this file.");
        return;
      } finally {
        setReading(false);
      }
    }
    const saved = row
      ? await run(kind + "/" + row.id, { ...input, version: row.version }, "PATCH")
      : await (kind === "documents" ? run : saveOnce)("weddings/" + wedding.id + "/" + kind, input);
    if (saved) {
      if (row) close("Changes saved.");
      else close(label[0].toUpperCase() + label.slice(1) + " added.", false, result.data);
    }
  }
  const status = (options: readonly string[]) => (
    <Select label="Status" name="status" defaultValue={row && "status" in row ? row.status : options[0]}>
      {options.map((s) => (
        <option key={s}>{s}</option>
      ))}
    </Select>
  );
  return (
    <Dialog wide={kind !== "budgets"} title={action} close={dismiss} pending={busy}>
      <form
        onSubmit={submit}
        onChange={() => {
          setDirty(true);
          setError("");
        }}
        className="flex min-h-0 flex-1 flex-col"
      >
        <fieldset
          disabled={busy || !!confirm}
          className="grid min-h-0 min-w-0 flex-1 content-start gap-4 overflow-y-auto px-1 pb-5 sm:grid-cols-2 [&>*]:min-w-0"
        >
          {kind !== "budgets" && (
            <div className="col-span-full">
              <Input
                label={
                  kind === "tasks"
                    ? "Task title"
                    : kind === "vendors"
                      ? "Business name"
                      : kind === "shopping"
                        ? "Item name"
                        : kind === "expenses"
                          ? "Expense name"
                          : "Document name"
                }
                name="name"
                required
                maxLength={120}
                defaultValue={row && "name" in row ? row.name : ""}
              />
            </div>
          )}
          {kind === "budgets" && (
            <>
              <Select label="Budget for" value={scope} onChange={(e) => setScope(e.target.value)}>
                <option>Overall</option>
                <option>Celebration</option>
                <option>Category</option>
              </Select>
              <Amount name="amount" label="Spending limit" value={budget?.amount} required />
            </>
          )}
          {kind === "tasks" && (
            <>
              <Input label="Due date" type="date" name="due" defaultValue={task?.due} />
              <Select label="Priority" name="priority" defaultValue={task?.priority ?? "Medium"}>
                <option>Low</option>
                <option>Medium</option>
                <option>High</option>
              </Select>
              {status(taskStates)}
            </>
          )}
          {kind !== "tasks" && kind !== "documents" && (kind !== "budgets" || scope === "Category") && (
            <div>
              <Input
                label="Category"
                name="category"
                list="category-options"
                maxLength={120}
                required={kind !== "shopping"}
                defaultValue={category}
                placeholder="Choose or type a category"
              />
              <datalist id="category-options">
                {categoryOptions.map((c) => (
                  <option value={c} key={c} />
                ))}
              </datalist>
            </div>
          )}
          {kind === "shopping" && (
            <>
              <Input
                label="Quantity"
                type="number"
                name="quantity"
                min={1}
                max={100000}
                required
                defaultValue={shop?.quantity ?? 1}
              />
              <Amount name="estimated" label="Estimated total" value={shop?.estimated} />
              <Amount name="actual" label="Actual total" value={shop?.actual} />
              {status(shoppingStates)}
            </>
          )}
          {(kind === "tasks" || kind === "shopping") && (
            <Select
              label={kind === "tasks" ? "Assigned to" : "Buyer"}
              name="assignee"
              defaultValue={assignee}
            >
              <option value="">Unassigned</option>
              {assignee && !members.some((m) => m.id === assignee) && (
                <option value={assignee}>Former member</option>
              )}
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                  {m.self ? " (you)" : ""}
                </option>
              ))}
            </Select>
          )}
          {kind === "expenses" && (
            <>
              <Input label="Expense date" name="date" type="date" defaultValue={expense?.date ?? ctx.today} />
              <Amount name="amount" label="Total amount" value={expense?.amount} required />
              <Amount name="paid" label="Paid so far" value={expense?.paid} />
              <Input
                label="Paid by"
                name="paidBy"
                list="payers"
                maxLength={120}
                defaultValue={expense?.paidBy}
              />
              <datalist id="payers">
                {members.map((m) => (
                  <option value={m.name} key={m.id} />
                ))}
              </datalist>
            </>
          )}
          {kind === "documents" && (
            <>
              {!row && (
                <div className="col-span-full">
                  <Input
                    name="pdf"
                    type="file"
                    accept=".pdf,application/pdf"
                    required
                    label="PDF file"
                    description="Up to 3 MB. All active wedding members can download this file."
                  />
                </div>
              )}
              <Select label="Type" name="category" defaultValue={document?.category}>
                <option>Receipt</option>
                <option>Contract</option>
                <option>Booking</option>
                <option>Invoice</option>
                <option>Other</option>
              </Select>
              <Select label="Expense" name="expenseId" defaultValue={document?.expenseId ?? draft.expenseId}>
                <option value="">No expense</option>
                {rowsOf(rows, "expenses").map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </Select>
            </>
          )}
          {(kind === "expenses" || kind === "documents") && (
            <Select label="Vendor" name="vendorId" defaultValue={vendorId}>
              <option value="">No vendor</option>
              {rowsOf(rows, "vendors").map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </Select>
          )}
          {kind === "vendors" ? (
            <>
              {status(vendorStates)}
              <Amount name="quote" label="Quoted amount" value={company?.quote} />
              <Input label="Contact person" name="contact" maxLength={120} defaultValue={company?.contact} />
              <Input label="Phone" type="tel" name="phone" maxLength={32} defaultValue={company?.phone} />
              <Input label="Email" name="email" type="email" maxLength={254} defaultValue={company?.email} />
              <Input
                label="Website"
                type="url"
                placeholder="https://"
                name="website"
                defaultValue={company?.website}
              />
              <Input label="Address" name="address" maxLength={400} defaultValue={company?.address} />
              <fieldset className="col-span-full">
                <legend className="text-label-lg">Celebrations</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {[...events, ...ctx.archived.filter((e) => company?.eventIds.includes(e.id))].map((e) => (
                    <label
                      key={e.id}
                      className="flex min-h-control cursor-pointer items-center gap-2 rounded-control border border-outline px-3 has-checked:bg-sage-tint"
                    >
                      <input
                        className="size-4 accent-primary"
                        name="eventIds"
                        type="checkbox"
                        value={e.id}
                        defaultChecked={company?.eventIds.includes(e.id) ?? e.id === current}
                      />
                      {eventName(ctx, e.id)}
                    </label>
                  ))}
                </div>
              </fieldset>
            </>
          ) : (
            (kind !== "budgets" || scope === "Celebration") && (
              <Select label="Celebration" name="eventId" defaultValue={current} required={kind === "budgets"}>
                <option value="">{kind === "budgets" ? "Choose a celebration" : "Whole wedding"}</option>
                {[...events, ...ctx.archived.filter((e) => e.id === current)].map((e) => (
                  <option key={e.id} value={e.id}>
                    {eventName(ctx, e.id)}
                  </option>
                ))}
              </Select>
            )
          )}
          {kind !== "budgets" && (
            <div className="col-span-full">
              <Textarea
                label={kind === "tasks" ? "Description" : "Notes"}
                name="notes"
                rows={3}
                maxLength={1000}
                defaultValue={row && "notes" in row ? row.notes : ""}
              />
            </div>
          )}
        </fieldset>
        <div className="shrink-0 border-t border-outline pt-3">
          <Feedback error={error} />
          {confirm ? (
            <div className="space-y-3 rounded-md bg-warning-container p-3">
              <p>
                {confirm === "discard"
                  ? "Discard your unsaved changes?"
                  : "Delete this " + label + " permanently?"}
              </p>
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="secondary" disabled={busy} onClick={() => setConfirm(null)}>
                  Keep editing
                </Button>
                <Button
                  variant="destructive"
                  disabled={busy}
                  onClick={async () => {
                    if (confirm === "discard") return close();
                    if (row && (await run(kind + "/" + row.id + "?version=" + row.version, {}, "DELETE")))
                      close("Deleted.", true);
                  }}
                >
                  {confirm === "discard" ? "Discard" : "Delete"}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap justify-end gap-2">
              {row && (
                <Button
                  disabled={busy}
                  variant="ghost"
                  className="mr-auto !px-2 !text-error"
                  onClick={() => setConfirm("delete")}
                >
                  Delete
                </Button>
              )}
              <Button variant="secondary" disabled={busy} onClick={() => dismiss()}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Saving…" : row ? "Save changes" : action}
              </Button>
            </div>
          )}
        </div>
      </form>
    </Dialog>
  );
}
export function Checklist({ ctx, close }: Pick<Props, "ctx" | "close">) {
  const { run, error, pending } = useRequest();
  const available = checklist
    .map((name, i) => ({ name, i }))
    .filter(({ name }) => !ctx.rows.some((r) => r.kind === "tasks" && r.name === name));
  const [selected, set] = useState(available.map((t) => t.i));
  return (
    <Dialog
      title="Wedding checklist"
      close={() => close()}
      pending={pending}
      description="Choose tasks to add to your wedding. Existing tasks are skipped."
    >
      {available.length === 0 && <p>Your list already includes every starter task.</p>}
      {available.map(({ name, i }) => (
        <label
          key={name}
          className="flex min-h-control cursor-pointer items-center gap-3 border-b border-outline"
        >
          <input
            className="size-4 accent-primary"
            type="checkbox"
            checked={selected.includes(i)}
            onChange={(e) => set(e.target.checked ? [...selected, i] : selected.filter((n) => n !== i))}
          />
          {name}
        </label>
      ))}
      <Feedback error={error} />
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" disabled={pending} onClick={() => close()}>
          Cancel
        </Button>
        <Button
          disabled={!selected.length || pending}
          onClick={async () => {
            const saved = await run("weddings/" + ctx.wedding.id + "/tasks/checklist", selected);
            if (saved) close("Added " + saved.saved + " tasks.");
          }}
        >
          Add selected ({selected.length})
        </Button>
      </div>
    </Dialog>
  );
}
