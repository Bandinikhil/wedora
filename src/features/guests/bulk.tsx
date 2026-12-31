import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/features/weddings/dialog";
import { Avatar, Icon, inputClass } from "@/features/weddings/shared";
import { useRequest } from "@/features/weddings/client";
import { useEditorNavigation } from "@/features/events/use-editor-navigation";
import { styleFor } from "@/features/events/celebrations";
import { phoneWarning } from "@/lib/whatsapp";
import { phoneKey, sides, type Guest } from "@/lib/guests";
import type { ScheduleItem } from "@/lib/wedding";
import type { Contact } from "./contacts";
import { assigned, batches, issuesFor, prepare, toggle, type Row } from "./review";

type Props = {
  weddingId: string;
  guests: Guest[];
  events: ScheduleItem[];
  contacts?: Contact[];
  close: (message?: string) => void;
};

const field = inputClass + " !bg-white !px-3 !text-body-md";
const check = "focus-ring size-[18px] shrink-0 cursor-pointer accent-primary disabled:cursor-default";
const pageSize = 25;

function ContactFields({
  row,
  issue,
  update,
}: {
  row: Row;
  issue?: string;
  update: (patch: Partial<Row>) => void;
}) {
  const warning = issue ?? (!row.guest && phoneWarning(row.phone));
  return (
    <>
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          aria-label={"Select " + (row.name || "contact " + (row.key + 1))}
          className={check}
          disabled={!!issue}
          checked={row.selected && !issue}
          onChange={(e) => update({ selected: e.target.checked })}
        />
        <span className="max-sm:hidden">
          <Avatar name={row.name || "?"} index={row.key} />
        </span>
      </label>
      {row.guest ? (
        <div className="min-w-0">
          <strong>{row.name}</strong>
          <p className="text-on-surface-muted">
            {[row.phone, row.guest.group, sides[row.guest.side]].filter(Boolean).join(" · ")}
          </p>
        </div>
      ) : (
        <div className="grid min-w-0 gap-2 sm:grid-cols-2">
          <input
            className={field}
            aria-label={"Name " + (row.key + 1)}
            maxLength={120}
            placeholder="Guest or family name"
            value={row.name}
            onChange={(e) => update({ name: e.target.value })}
          />
          <div className="flex min-w-0 flex-wrap gap-1">
            <input
              type="tel"
              className={field + " flex-1 basis-[9rem]"}
              aria-label={"Phone " + (row.key + 1)}
              maxLength={32}
              placeholder="Phone number"
              value={row.phone}
              onChange={(e) => update({ phone: e.target.value })}
            />
            {row.phones.length > 1 && (
              <select
                aria-label={"Saved numbers for " + row.name}
                className={field + " !w-[6.6rem] shrink-0 !px-1 !text-body-sm"}
                value=""
                onChange={(e) => update({ phone: e.target.value })}
              >
                <option value="" disabled>
                  {row.phones.length} numbers
                </option>
                {row.phones.map((phone) => (
                  <option key={phone}>{phone}</option>
                ))}
              </select>
            )}
          </div>
        </div>
      )}
      {warning && <p className="col-start-2 text-body-sm text-warning">{warning}</p>}
    </>
  );
}

function resultMessage(importing: boolean, saved: number, skipped: number) {
  return (
    saved +
    (saved === 1 ? " guest " : " guests ") +
    (importing ? "added." : "updated.") +
    (skipped ? " " + skipped + " already listed." : "")
  );
}

export function BulkGuests({ weddingId, guests, events, contacts, close }: Props) {
  const importing = !!contacts;
  const [rows, setRows] = useState(() => prepare(guests, contacts));
  const [review, setReview] = useState(false);
  const [query, search] = useState("");
  const [reviewQuery, searchSelected] = useState("");
  const [page, setPage] = useState(0);
  const [group, setGroup] = useState("");
  const [side, setSide] = useState("both");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ saved: 0, skipped: 0 });
  const { saveOnce, error, setError } = useRequest();
  const issues = issuesFor(rows, guests);
  const selected = rows.filter((r) => r.selected && !issues.has(r.key));
  const changes = selected.filter((r) => importing || r.eventIds.length);
  const links = changes.filter((r) => r.guest?.linkExpires).length;
  const term = (review ? reviewQuery : query).toLowerCase().trim();
  const matches = (review ? selected : rows).filter((r) => {
    if (!term) return true;
    const original = contacts?.[r.key];
    return [
      r.name,
      r.phone,
      r.guest?.group,
      r.guest && sides[r.guest.side],
      original?.name,
      ...(original?.phones ?? []),
    ].some((v) => v?.toLowerCase().includes(term));
  });
  const available = matches.filter((r) => !issues.has(r.key));
  const all = available.length > 0 && available.every((r) => r.selected);
  const current = Math.min(page, Math.max(0, Math.ceil(matches.length / pageSize) - 1));
  const start = current * pageSize;
  const completed = progress.saved + progress.skipped;
  const [discard, setDiscard] = useState<number | null>(null);
  const leave = useEditorNavigation(
    () => busy || !!selected.length,
    (delta) => {
      if (!busy) setDiscard(delta);
    },
  );
  function dismiss() {
    leave();
    close(completed ? resultMessage(importing, progress.saved, progress.skipped) : undefined);
    if (discard) history.go(discard);
  }
  if (discard !== null)
    return (
      <Dialog
        title="Discard selections?"
        close={() => setDiscard(null)}
        description="Unsaved choices will be lost. Any guests already saved will stay on your guest list."
      >
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={() => setDiscard(null)}>
            Keep editing
          </Button>
          <Button variant="destructive" onClick={dismiss}>
            Discard
          </Button>
        </div>
      </Dialog>
    );
  function switchStep(next: boolean) {
    setPage(0);
    searchSelected("");
    setReview(next);
    setError("");
  }
  function change(target: Row[], fn: (row: Row) => Row) {
    const keys = new Set(target.map((r) => r.key));
    setRows(rows.map((row) => (keys.has(row.key) ? fn(row) : row)));
  }
  async function save() {
    if (busy || !changes.length) return;
    setBusy(true);
    let { saved, skipped } = progress;
    for (const batch of batches(changes, group, side)) {
      const result = await saveOnce(
        "weddings/" + weddingId + "/guests/" + (importing ? "import" : "assign"),
        batch.map((item) => item.data),
      );
      if (result?.saved === undefined) {
        setBusy(false);
        return;
      }
      saved += result.saved;
      skipped += batch.length - result.saved;
      const done = new Set(batch.map((item) => item.key));
      const completedPhones = new Set(changes.filter((r) => done.has(r.key)).map((r) => phoneKey(r.phone)));
      setRows((previous) =>
        previous.filter(
          (row) => !done.has(row.key) && (!importing || !completedPhones.has(phoneKey(row.phone))),
        ),
      );
      setProgress({ saved, skipped });
    }
    leave();
    close(resultMessage(importing, saved, skipped));
  }
  return (
    <Dialog
      wide="large"
      pending={busy}
      close={() => (selected.length ? setDiscard(0) : dismiss())}
      title={review ? "Assign celebrations" : importing ? "Review contacts" : "Choose guests"}
      description={
        review
          ? "Choose celebrations for everyone, then adjust individual invitations below."
          : importing
            ? "Edit names and numbers here. Only selected contacts will join the guest list."
            : "Select guests to add celebrations. Their current invitations and replies will stay in place."
      }
    >
      <fieldset disabled={busy} className="flex min-h-0 min-w-0 flex-1 flex-col text-body-md">
        {(!review || selected.length > 10 || reviewQuery) && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <input
              className={field + " sm:max-w-sm"}
              type="search"
              aria-label={review ? "Search selected" : "Search contacts"}
              value={review ? reviewQuery : query}
              placeholder={importing ? "Search names or numbers" : "Search names, numbers or groups"}
              onChange={(e) => {
                (review ? searchSelected : search)(e.target.value);
                setPage(0);
              }}
            />
            {review ? (
              <span>
                {matches.length} of {selected.length} selected
              </span>
            ) : (
              <label className="flex min-h-10 cursor-pointer items-center gap-2 font-medium text-primary-hover">
                <input
                  className={check}
                  type="checkbox"
                  checked={all}
                  disabled={!available.length}
                  onChange={() => change(available, (r) => ({ ...r, selected: !all }))}
                />
                Select all {available.length} {term ? "matches" : importing ? "available contacts" : "guests"}
              </label>
            )}
          </div>
        )}
        <div
          key={String(review) + "-" + current}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
        >
          {review && (
            <div className="mb-4 space-y-3 rounded-lg border border-outline bg-canvas p-4">
              {importing && (
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="font-medium">
                    Side for everyone
                    <select
                      className={field + " mt-1"}
                      value={side}
                      onChange={(e) => setSide(e.target.value)}
                    >
                      {Object.entries(sides).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="font-medium">
                    Group (optional)
                    <input
                      className={field + " mt-1"}
                      maxLength={80}
                      value={group}
                      placeholder="Family, friends, colleagues…"
                      onChange={(e) => setGroup(e.target.value)}
                    />
                  </label>
                </div>
              )}
              <div>
                <p className="mb-2 font-medium">For all {selected.length} selected</p>
                <div className="flex flex-wrap gap-2">
                  {events.map((event) => {
                    const on = selected.every((r) => assigned(r, event.id) || r.eventIds.includes(event.id));
                    const locked = selected.every((r) => assigned(r, event.id));
                    return (
                      <button
                        key={event.id}
                        type="button"
                        aria-pressed={on}
                        aria-label={event.name + " for everyone"}
                        disabled={locked}
                        onClick={() => change(selected, (r) => toggle(r, event.id, !on))}
                        className="focus-ring flex min-h-control cursor-pointer items-center gap-2 rounded-control border border-outline bg-white px-3 font-medium aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-white disabled:opacity-60"
                      >
                        <Icon name={styleFor(event.name).icon} />
                        {event.name}
                      </button>
                    );
                  })}
                  {!events.length && <p>Add celebrations later from the guest list.</p>}
                </div>
              </div>
            </div>
          )}
          <div className="flex flex-wrap justify-between gap-1 rounded-t-control bg-warm-surface px-3 py-2.5 text-body-sm font-medium">
            <span>{review ? "Individual invitations" : matches.length + " found"}</span>
            {review ? (
              <span>
                {importing
                  ? selected.filter((r) => !r.eventIds.length).length + " without celebrations"
                  : "Existing celebrations are locked"}
              </span>
            ) : (
              importing &&
              matches.length > available.length && (
                <span className="text-warning">
                  {matches.length - available.length} unavailable · check details
                </span>
              )
            )}
          </div>
          {!matches.length && (
            <p className="p-6 text-center text-on-surface-muted">No matches. Try another search.</p>
          )}
          <ul className="divide-y divide-outline border-b border-outline">
            {matches.slice(start, start + pageSize).map((row) => (
              <li key={row.key} className="px-1 py-3 sm:px-3">
                {review ? (
                  <div className="grid items-center gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                    <div className="flex items-center gap-3">
                      <Avatar name={row.name} index={row.key} />
                      <div>
                        <strong>{row.name}</strong>
                        <p className="text-body-sm text-on-surface-muted">{row.phone}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {events.map((event) => (
                        <label
                          key={event.id}
                          className="flex min-h-10 cursor-pointer items-center gap-2 rounded-control border border-outline px-2.5 has-checked:border-primary/40 has-checked:bg-sage-tint has-disabled:cursor-default has-disabled:opacity-65"
                        >
                          <input
                            type="checkbox"
                            className={check}
                            aria-label={event.name + " for " + row.name}
                            disabled={assigned(row, event.id)}
                            checked={assigned(row, event.id) || row.eventIds.includes(event.id)}
                            onChange={(e) => change([row], (r) => toggle(r, event.id, e.target.checked))}
                          />
                          {event.name}
                        </label>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1">
                    <ContactFields
                      row={row}
                      issue={issues.get(row.key)}
                      update={(patch) => change([row], (r) => ({ ...r, ...patch }))}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
        {matches.length > pageSize && (
          <div className="flex items-center justify-between">
            <Button variant="ghost" disabled={!current} onClick={() => setPage(current - 1)}>
              Previous
            </Button>
            {start + 1}–{Math.min(matches.length, start + pageSize)} of {matches.length}
            <Button
              variant="ghost"
              disabled={start + pageSize >= matches.length}
              onClick={() => setPage(current + 1)}
            >
              Next
            </Button>
          </div>
        )}
        {review && !!links && (
          <p className="mt-2 rounded-control bg-warning-container p-2 text-warning">
            {links} existing RSVP{" "}
            {links === 1
              ? "link will be disabled. Share a new link"
              : "links will be disabled. Share new links"}{" "}
            after saving.
          </p>
        )}
        {error && (
          <p role="alert" className="mt-2 text-error">
            {error}
          </p>
        )}
        {completed > 0 && <p role="status">{resultMessage(importing, progress.saved, progress.skipped)}</p>}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-outline pt-3">
          {review ? (
            <Button variant="ghost" onClick={() => switchStep(false)}>
              Back
            </Button>
          ) : (
            <strong>{selected.length} selected</strong>
          )}
          {review ? (
            <Button disabled={!changes.length || busy} onClick={save}>
              {busy
                ? "Saving…"
                : (importing ? "Import " : "Update ") +
                  changes.length +
                  (changes.length === 1 ? " guest" : " guests")}
            </Button>
          ) : (
            <Button disabled={!selected.length} onClick={() => switchStep(true)}>
              Continue
            </Button>
          )}
        </div>
      </fieldset>
    </Dialog>
  );
}
