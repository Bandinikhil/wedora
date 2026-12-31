"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, ButtonLink, IconButton } from "@/components/ui/button";
import { Feedback, heading, Icon, inputClass, panel } from "@/features/weddings/shared";
import { Workspace } from "@/features/workspace/workspace";
import { useRequest } from "@/features/weddings/client";
import { formatDate } from "@/lib/wedding";
import {
  modules,
  money,
  rowsOf,
  taskStates,
  shoppingStates,
  vendorStates,
  type Item,
  type Row,
  type OfKind,
} from "@/lib/planning";
import { Editor, Checklist } from "./editor";
import { Overview, Stats } from "./summary";
import { Discovery } from "./discover";
import { box, eventName, link, maps, title, type Context, type Draft } from "./common";

function includesEvent(item: Item, event: string) {
  return item.kind === "vendors" ? item.eventIds.includes(event) : item.eventId === event;
}
function describe(r: Row, ctx: Context) {
  const person = (id: string) =>
    id ? (ctx.members.find((m) => m.id === id)?.name ?? "Former member") : "Unassigned";
  switch (r.kind) {
    case "tasks":
      return [
        person(r.assignee),
        r.priority + " priority",
        r.due ? "Due " + formatDate(r.due) : "No deadline",
      ];
    case "shopping":
      return [
        r.category,
        person(r.assignee),
        "Qty " + r.quantity,
        money(r.estimated) + " estimated",
        money(r.actual) + " actual",
      ];
    case "vendors":
      return [r.category, r.contact, r.phone, r.quote ? money(r.quote) + " quoted" : "Awaiting quote"];
    case "expenses":
      return [
        r.category,
        money(r.amount),
        money(r.paid) + " paid",
        r.paidBy && "By " + r.paidBy,
        r.date && formatDate(r.date),
      ];
    case "documents":
      return [r.category, "PDF", rowsOf(ctx.rows, "expenses").find((e) => e.id === r.expenseId)?.name];
    default:
      return [];
  }
}
const payment = (e: OfKind<"expenses">) =>
  e.paid === e.amount ? "Paid" : e.paid ? "Partially paid" : "Unpaid";
function VendorDetails({ ctx, v, edit }: { ctx: Context; v: OfKind<"vendors">; edit: (d: Draft) => void }) {
  const expenses = rowsOf(ctx.rows, "expenses").filter((e) => e.vendorId === v.id);
  const { paid, total, balance } = ctx.summary.vendors.balances[v.id];
  const docs = rowsOf(ctx.rows, "documents").filter(
    (d) => d.vendorId === v.id || expenses.some((e) => e.id === d.expenseId),
  );
  const admin = ctx.wedding.role === "admin";
  return (
    <>
      <Link className={link} href="/vendors">
        ← All vendors
      </Link>
      <section className={box + " space-y-3"}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-primary">
              {v.category} · {v.status}
            </p>
            <h1 className={heading}>{v.name}</h1>
          </div>
          {ctx.wedding.role !== "member" && (
            <Button variant="secondary" onClick={() => edit({ kind: "vendors", row: v })}>
              Edit vendor
            </Button>
          )}
        </div>
        <p>{v.contact}</p>
        <p>{v.address}</p>
        <div className="flex flex-wrap gap-x-5">
          {v.phone && (
            <a className={link} href={"tel:" + v.phone}>
              {v.phone}
            </a>
          )}
          {v.email && (
            <a className={link} href={"mailto:" + v.email}>
              {v.email}
            </a>
          )}
          {v.website && (
            <a className={link} href={v.website} target="_blank" rel="noreferrer">
              Website ↗
            </a>
          )}
          <a
            className={link}
            href={maps(v.name + " " + (v.address || ctx.wedding.city), v.placeId)}
            target="_blank"
            rel="noreferrer"
          >
            Google Maps ↗
          </a>
        </div>
        <div className="flex flex-wrap gap-2">
          {v.eventIds.map((id) => (
            <span className="rounded-full bg-champagne px-3 py-1" key={id}>
              {eventName(ctx, id)}
            </span>
          ))}
        </div>
        <p className="whitespace-pre-wrap">{v.notes}</p>
      </section>
      <Stats
        items={[
          ["Quote", money(v.quote)],
          ["Expenses", money(total)],
          ["Paid", money(paid)],
          ["Balance", money(balance)],
        ]}
      />
      <section className={box + " space-y-3"}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className={title}>Payments & expenses</h2>
          {admin && <Button onClick={() => edit({ kind: "expenses", vendorId: v.id })}>Add expense</Button>}
        </div>
        <p className="text-on-surface-muted">
          Record the full amount once. Update paid so far for each advance or instalment.
        </p>
        {expenses.map((e) => (
          <div
            key={e.id}
            className="flex flex-wrap items-center justify-between gap-3 border-t border-outline pt-3"
          >
            <span>
              {e.name} · {money(e.paid)} of {money(e.amount)} paid
            </span>
            {admin && (
              <Button variant="secondary" onClick={() => edit({ kind: "expenses", row: e })}>
                Update payment
              </Button>
            )}
          </div>
        ))}
      </section>
      <section className={box}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className={title}>Contracts & receipts</h2>
          {ctx.wedding.role !== "member" && (
            <Button variant="secondary" onClick={() => edit({ kind: "documents", vendorId: v.id })}>
              Add document
            </Button>
          )}
        </div>
        {!docs.length && <p className="mt-2 text-on-surface-muted">No documents linked yet.</p>}
        {docs.map((d) => (
          <a key={d.id} className={link + " mr-4"} href={"/api/v1/documents/" + d.id + "/download"}>
            {d.name} ↓
          </a>
        ))}
      </section>
    </>
  );
}
export function Planner(ctx: Context) {
  const { kind, wedding, profile, today, events, rows, vendor, discover } = ctx;
  const [page, noun, icon, subtitle] = modules[kind];
  const admin = wedding.role === "admin";
  const manage = admin || (wedding.role === "manager" && kind !== "expenses");
  const [draft, edit] = useState<Draft>();
  const [checklist, showChecklist] = useState(false);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [category, setCategory] = useState("");
  const [mine, setMine] = useState(false);
  const selected = useSearchParams().get("event") ?? "";
  const [event, setEvent] = useState(events.some((e) => e.id === selected) ? selected : "");
  const { run, error, pending } = useRequest();
  const router = useRouter();
  const [refreshing, refresh] = useTransition();
  const self = ctx.members.find((m) => m.self)?.id;
  function close(message = "", deleted = false, created?: Item) {
    edit(undefined);
    showChecklist(false);
    setMessage(message);
    if (!message) return;
    if ((deleted && draft?.row?.id === vendor?.id) || discover) {
      router.push("/vendors");
      return;
    }
    if (!draft?.row) {
      setSearch("");
      setFilter("");
      setMine(false);
      setCategory("");
      if (event && (checklist || (created?.kind === kind && !includesEvent(created, event)))) {
        setEvent("");
        if (selected) {
          const url = new URL(window.location.href);
          url.searchParams.delete("event");
          window.history.replaceState(null, "", url);
        }
      }
    }
    refresh(() => router.refresh());
  }
  const all = rowsOf(rows, kind);
  const statusOptions =
    kind === "tasks"
      ? [...taskStates, "Overdue"]
      : kind === "shopping"
        ? shoppingStates
        : kind === "vendors"
          ? vendorStates
          : kind === "expenses"
            ? ["Unpaid", "Partially paid", "Paid"]
            : [];
  const categories = Array.from(
    new Set(all.flatMap((r) => ("category" in r && r.category ? [r.category] : []))),
  ).sort();
  const filtered = all.filter((r) => {
    if (event && !includesEvent(r, event)) return false;
    if (mine && (!("assignee" in r) || r.assignee !== self)) return false;
    if (category && (!("category" in r) || r.category !== category)) return false;
    if (filter === "Overdue" && !(r.kind === "tasks" && r.due && r.due < today && r.status !== "Completed"))
      return false;
    if (
      filter &&
      filter !== "Overdue" &&
      filter !== (r.kind === "expenses" ? payment(r) : "status" in r ? r.status : "")
    )
      return false;
    return [r.name, r.notes, ...describe(r, ctx)]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase());
  });
  if (kind === "tasks")
    filtered.sort((a, b) =>
      a.kind === "tasks" && b.kind === "tasks"
        ? Number(a.status === "Completed") - Number(b.status === "Completed") ||
          (a.due || "z").localeCompare(b.due || "z")
        : 0,
    );
  const add = () => edit({ kind, eventId: events.some((e) => e.id === event) ? event : "", category });
  return (
    <Workspace
      {...{ page, wedding, profile, today }}
      detail={vendor?.name ?? (discover ? "Discover" : undefined)}
    >
      {message && (
        <p role="status" className="rounded-md bg-sage-tint p-3">
          {message}
        </p>
      )}
      <Feedback error={error} />
      {vendor ? (
        <VendorDetails v={vendor} ctx={ctx} edit={edit} />
      ) : discover ? (
        <Discovery ctx={ctx} edit={edit} />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className={heading}>{page}</h1>
              <p className="mt-1 text-on-surface-muted">{subtitle}</p>
            </div>
            {manage && (
              <div className="flex flex-wrap gap-2">
                {kind === "tasks" && (
                  <Button variant="secondary" onClick={() => showChecklist(true)}>
                    Use checklist
                  </Button>
                )}
                {kind === "vendors" && (
                  <ButtonLink variant="secondary" href="/vendors/discover">
                    Discover vendors
                  </ButtonLink>
                )}
                <Button onClick={add}>
                  <Icon name="add" />
                  Add {noun}
                </Button>
              </div>
            )}
          </div>
          <Overview ctx={ctx} edit={edit} />
          <section className={panel + " overflow-hidden"}>
            <div className="flex flex-wrap items-center gap-2 border-b border-outline p-4">
              <input
                className={inputClass + " !w-auto min-w-0 flex-1 max-sm:basis-full sm:min-w-44"}
                aria-label="Search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={"Search " + (kind === "shopping" ? "items" : kind)}
              />
              <select
                className={inputClass + " !w-auto max-w-full max-sm:flex-auto"}
                aria-label="Filter by celebration"
                value={event}
                onChange={(e) => setEvent(e.target.value)}
              >
                <option value="">All celebrations</option>
                {[...events, ...ctx.archived].map((e) => (
                  <option value={e.id} key={e.id}>
                    {eventName(ctx, e.id)}
                  </option>
                ))}
              </select>
              {!!statusOptions.length && (
                <select
                  className={inputClass + " !w-auto max-sm:flex-auto"}
                  aria-label="Filter by status"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="">All statuses</option>
                  {statusOptions.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              )}
              {!!categories.length && (
                <select
                  aria-label="Filter by category"
                  className={inputClass + " !w-auto max-w-full max-sm:flex-auto"}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="">All categories</option>
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              )}
              {(kind === "tasks" || kind === "shopping") && (
                <label className="flex min-h-control cursor-pointer items-center gap-2 px-2">
                  <input
                    className="size-4 accent-primary"
                    type="checkbox"
                    checked={mine}
                    onChange={(e) => setMine(e.target.checked)}
                  />
                  {kind === "tasks" ? "My tasks" : "My items"}
                </label>
              )}
            </div>
            {!filtered.length && (
              <div className="grid justify-items-center gap-3 px-5 py-10 text-center sm:py-14">
                <span className="grid size-14 place-items-center rounded-full bg-champagne">
                  <Icon name={icon} size={26} />
                </span>
                <h2 className={title}>
                  {all.length
                    ? "No matches"
                    : kind === "shopping"
                      ? "Your list is empty"
                      : "No " + kind + " yet"}
                </h2>
                {all.length ? (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setFilter("");
                      setSearch("");
                      setCategory("");
                      setEvent("");
                      setMine(false);
                    }}
                  >
                    Clear filters
                  </Button>
                ) : manage ? (
                  <button className={link} onClick={add}>
                    Add your first {noun} <Icon name="arrow_forward" />
                  </button>
                ) : (
                  <p>New entries will appear here.</p>
                )}
              </div>
            )}
            <div className="divide-y divide-outline">
              {filtered.map((r) => {
                const states =
                  r.kind === "tasks"
                    ? taskStates
                    : r.kind === "shopping"
                      ? shoppingStates
                      : r.kind === "vendors"
                        ? vendorStates
                        : null;
                const canUpdate = manage || ("assignee" in r && r.assignee === self);
                const ids = r.kind === "vendors" ? r.eventIds : [r.eventId].filter(Boolean);
                const supplier =
                  "vendorId" in r ? rowsOf(rows, "vendors").find((v) => v.id === r.vendorId) : undefined;
                const done =
                  (r.kind === "tasks" && r.status === "Completed") ||
                  (r.kind === "shopping" && r.status === "Purchased");
                const overdue = r.kind === "tasks" && !done && r.due && r.due < today;
                return (
                  <article className="flex flex-wrap items-center gap-3 p-4 sm:gap-4 sm:px-6" key={r.id}>
                    <span
                      className={
                        "grid size-10 shrink-0 place-items-center rounded-md " +
                        (done ? "bg-sage-tint" : overdue ? "bg-rose-tint" : "bg-warm-surface")
                      }
                    >
                      <Icon name={icon} size={21} />
                    </span>
                    <div className="min-w-0 flex-1 basis-44">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className={"text-title-md " + (done ? "text-on-surface-muted line-through" : "")}>
                          {r.kind === "vendors" ? (
                            <Link
                              className="focus-ring text-primary hover:underline"
                              href={"/vendors/" + r.id}
                            >
                              {r.name} →
                            </Link>
                          ) : (
                            r.name
                          )}
                        </h2>
                        {ids.map((id) => (
                          <span key={id} className="rounded-full bg-lavender-mist px-2.5 py-1 text-label-md">
                            {eventName(ctx, id)}
                          </span>
                        ))}
                        {overdue && (
                          <span className="rounded-full bg-error-container px-2.5 py-1 text-label-md text-error">
                            Overdue
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-body-sm text-on-surface-muted">
                        {describe(r, ctx).filter(Boolean).join(" · ")}
                      </p>
                      {supplier && (
                        <Link className={link} href={"/vendors/" + supplier.id}>
                          {supplier.name} →
                        </Link>
                      )}
                      {r.notes && (
                        <details className="mt-1 text-body-sm">
                          <summary className="focus-ring cursor-pointer text-primary">
                            {r.kind === "tasks" ? "Description" : "Notes"}
                          </summary>
                          <p className="mt-1 whitespace-pre-wrap">{r.notes}</p>
                        </details>
                      )}
                      {r.kind === "expenses" && (
                        <div className="flex flex-wrap gap-3">
                          {rowsOf(rows, "documents")
                            .filter((d) => d.expenseId === r.id)
                            .map((d) => (
                              <a className={link} key={d.id} href={"/api/v1/documents/" + d.id + "/download"}>
                                {d.name} ↓
                              </a>
                            ))}
                          {manage && (
                            <button
                              className={link}
                              onClick={() =>
                                edit({
                                  kind: "documents",
                                  expenseId: r.id,
                                  vendorId: r.vendorId,
                                  eventId: r.eventId,
                                })
                              }
                            >
                              Attach PDF
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="flex max-w-full items-center gap-2 max-sm:ml-auto">
                      {states &&
                        "status" in r &&
                        (canUpdate ? (
                          <select
                            className={
                              inputClass +
                              " !w-auto !border-outline " +
                              (done || r.status === "Booked"
                                ? "!bg-sage-tint"
                                : overdue
                                  ? "!bg-rose-tint"
                                  : "!bg-canvas")
                            }
                            aria-label={"Status for " + r.name}
                            value={r.status}
                            disabled={pending || refreshing}
                            onChange={async (e) => {
                              if (
                                await run(
                                  kind + "/" + r.id,
                                  { version: r.version, status: e.target.value },
                                  "PATCH",
                                )
                              ) {
                                setMessage("Status updated.");
                                refresh(() => router.refresh());
                              }
                            }}
                          >
                            {states.map((s) => (
                              <option key={s}>{s}</option>
                            ))}
                          </select>
                        ) : (
                          <span>{r.status}</span>
                        ))}
                      {r.kind === "expenses" && (
                        <span
                          className={
                            "rounded-full px-3 py-1 text-label-lg " +
                            (r.paid === r.amount ? "bg-sage-tint" : "bg-champagne")
                          }
                        >
                          {payment(r)}
                        </span>
                      )}
                      {r.kind === "documents" && (
                        <a className={link} href={"/api/v1/documents/" + r.id + "/download"}>
                          Download ↓
                        </a>
                      )}
                      {manage && (
                        <IconButton
                          aria-label={"Edit " + r.name}
                          variant="ghost"
                          onClick={() => edit({ kind, row: r })}
                        >
                          <Icon name="edit" />
                        </IconButton>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </>
      )}
      {draft && <Editor {...{ draft, ctx, close }} />}
      {checklist && <Checklist {...{ ctx, close }} />}
    </Workspace>
  );
}
