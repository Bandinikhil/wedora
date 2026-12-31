import { useState } from "react";
import { detailsSchema, type Details } from "@/lib/wedding";
import { Button } from "@/components/ui/button";
import { Feedback, Icon, inputClass, secondary } from "./shared";

export function DetailsForm({
  value,
  onChange,
  onBack,
  onNext,
  pending = false,
  error = "",
  editing = false,
  personalized = false,
}: {
  value: Details;
  onChange: (value: Details, personalized: boolean) => void;
  personalized?: boolean;
  onBack: () => void;
  onNext: (value: Details) => void;
  pending?: boolean;
  error?: string;
  editing?: boolean;
}) {
  const [validation, setValidation] = useState("");
  function change(key: keyof Details, text: string | null) {
    const next = { ...value, [key]: text };
    if (!editing && !personalized && (key === "bride" || key === "groom")) {
      next.name = suggest(next);
    }
    onChange(next, personalized || key === "name");
  }
  function field(key: keyof Details, label: string, placeholder: string, limit: number) {
    return (
      <label className="flex min-w-0 flex-col gap-1.5 text-label-lg">
        <span>
          {label}{" "}
          {key === "city" ? (
            <span className="font-normal text-on-surface-muted">(optional)</span>
          ) : (
            <span aria-hidden="true" className="text-error">
              *
            </span>
          )}
        </span>
        <input
          className={inputClass}
          disabled={pending}
          required={key !== "city"}
          maxLength={limit}
          placeholder={placeholder}
          value={value[key] ?? ""}
          onChange={(e) => change(key, e.target.value)}
        />
      </label>
    );
  }
  return (
    <form
      className="flex flex-col gap-4 md:gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        const result = detailsSchema.safeParse(value);
        if (!result.success) {
          setValidation(result.error.issues[0].message);
          return;
        }
        setValidation("");
        onNext(result.data);
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {field("bride", "Bride's name", "Enter bride’s name", 80)}
        {field("groom", "Groom's name", "Enter groom’s name", 80)}
      </div>
      <div>
        {field("name", "Wedding name", "Name your wedding", 180)}
        {!editing && (
          <p className="mt-1.5 hidden text-body-sm text-on-surface-muted md:block">
            Suggested automatically from your names. Feel free to personalize it.
          </p>
        )}
      </div>
      <label className="flex flex-col gap-1.5 text-label-lg">
        Wedding date
        <input
          type="date"
          className={inputClass}
          required={value.date !== null}
          disabled={pending || value.date === null}
          value={value.date ?? ""}
          onChange={(e) => change("date", e.target.value)}
        />
      </label>
      <label className="flex min-h-10 cursor-pointer items-center gap-2.5">
        <input
          type="checkbox"
          disabled={pending}
          className="size-4 accent-primary"
          checked={value.date === null}
          onChange={(e) => change("date", e.target.checked ? null : "")}
        />
        We haven’t decided the date yet
      </label>
      {field("city", "Wedding city", "Enter city", 120)}
      <Feedback error={validation || error} />
      <div className="flex justify-between gap-3 border-t border-outline pt-4">
        <Button variant="secondary" className={secondary} disabled={pending} onClick={onBack}>
          {editing ? "Cancel" : "Back"}
        </Button>
        <Button type="submit" className="max-md:flex-1" disabled={pending}>
          {editing ? (
            pending ? (
              "Saving…"
            ) : (
              "Save changes"
            )
          ) : (
            <>
              Continue <Icon name="arrow_forward" />
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
function suggest({ groom, bride }: Details) {
  return groom.trim() && bride.trim() ? groom.trim() + " & " + bride.trim() + "'s Wedding" : "";
}
