import { useState } from "react";
import { Button } from "@/components/ui/button";
import { defaults, eventName, normalizeName } from "@/lib/wedding";
import { EventIcon, styleFor } from "@/features/events/celebrations";
import { Feedback, Icon, inputClass, secondary } from "./shared";

export function SelectEvents({
  events,
  custom,
  onChange,
  onBack,
  submit,
  pending,
  error,
}: {
  events: string[];
  custom: string;
  onChange: (events: string[], custom: string) => void;
  onBack: () => void;
  submit: () => void;
  pending: boolean;
  error: string;
}) {
  const [validation, setValidation] = useState("");
  const names = [...defaults, ...events.filter((n) => !defaults.includes(n))];
  function update(list: string[], text = custom) {
    if (list.length > 50) {
      setValidation("Choose up to 50 celebrations.");
      return;
    }
    setValidation("");
    onChange(list, text);
  }
  return (
    <fieldset disabled={pending}>
      <div className="grid gap-3 sm:grid-cols-2 md:gap-4 lg:grid-cols-3">
        {names.map((name) => {
          const selected = events.includes(name);
          const standard = defaults.includes(name);
          const { description, short } = styleFor(name);
          return (
            <button
              type="button"
              key={name}
              aria-pressed={selected}
              aria-label={standard ? name : "Remove " + name}
              className={
                "focus-ring relative flex cursor-pointer items-center gap-3 rounded-md border-2 bg-surface p-4 text-left hover:bg-canvas md:min-h-[152px] md:flex-col md:items-start md:justify-between md:p-5 " +
                (selected ? "border-primary" : "border-outline")
              }
              onClick={() => update(selected ? events.filter((n) => n !== name) : [...events, name])}
            >
              <EventIcon name={name} />
              <span className="flex-1 wrap-anywhere md:flex-none">
                <span className="block text-title-md">{name}</span>
                <span className="text-body-sm text-on-surface-muted">
                  <span className="md:hidden">{short}</span>
                  <span className="hidden md:inline">{description}</span>
                </span>
              </span>
              <span
                className={
                  "inline-grid size-6 shrink-0 place-items-center rounded-full md:absolute md:top-5 md:right-5 " +
                  (selected ? "bg-primary text-white" : "border border-outline")
                }
              >
                {selected && <Icon name={standard ? "check" : "close"} size={16} />}
              </span>
            </button>
          );
        })}
        <form
          className="flex flex-col justify-between gap-3 rounded-md border-2 border-dashed border-outline p-4 md:p-5"
          onSubmit={(e) => {
            e.preventDefault();
            const result = eventName.safeParse(custom);
            if (!result.success) {
              setValidation(result.error.issues[0].message);
              return;
            }
            if (names.some((n) => normalizeName(n) === normalizeName(result.data))) {
              setValidation("That celebration is already listed.");
              return;
            }
            update([...events, result.data], "");
          }}
        >
          <label htmlFor="custom" className="flex items-center gap-2 text-title-md">
            <span className="hidden md:inline">
              <Icon name="add_circle_outline" />
            </span>
            + Add custom event
          </label>
          <div className="flex gap-2">
            <input
              id="custom"
              placeholder="Event name"
              className={inputClass + " !bg-surface"}
              maxLength={80}
              value={custom}
              onChange={(e) => update(events, e.target.value)}
            />
            <Button
              type="submit"
              variant="secondary"
              className={secondary + " shrink-0 !bg-warm-surface !px-3"}
            >
              Add
            </Button>
          </div>
        </form>
      </div>
      <Feedback error={validation || error} />
      <div className="mt-5 flex items-center gap-3 border-t border-outline pt-3 md:mt-8 md:pt-4">
        <p className="mr-auto hidden text-body-sm text-on-surface-muted md:block">
          Dates, times and venues can be added later inside your workspace.
        </p>
        <Button variant="secondary" className={secondary} onClick={onBack}>
          Back
        </Button>
        <Button
          disabled={pending}
          className="max-md:flex-1"
          onClick={() =>
            custom.trim()
              ? setValidation("Add your custom event or clear its name first.")
              : events.length
                ? submit()
                : setValidation("Choose at least one celebration.")
          }
        >
          {pending ? "Creating your workspace…" : "Create wedding"}
        </Button>
      </div>
    </fieldset>
  );
}
