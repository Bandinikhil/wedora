"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import { z } from "zod";
import { defaults, detailsSchema, type Profile } from "@/lib/wedding";
import couple from "@/features/marketing/assets/wedding-couple.webp";
import { DetailsForm } from "./details";
import { Welcome, PasteLink } from "./welcome";
import { SelectEvents } from "./select-events";
import { heading, Icon, panel, Top } from "./shared";
import { useRequest } from "./client";

const draftSchema = z.object({
  details: z.object({
    bride: z.string(),
    groom: z.string(),
    name: z.string(),
    date: z.string().nullable(),
    city: z.string(),
  }),
  events: z.array(z.string()),
  custom: z.string().max(80).optional(),
  personalized: z.boolean().optional(),
});
type Draft = z.infer<typeof draftSchema>;
const empty: Draft = { details: { bride: "", groom: "", name: "", date: "", city: "" }, events: defaults };

export function Onboarding({ profile, userId }: { profile: Profile; userId: string }) {
  const key = "wedora-draft-" + userId;
  const [draft, setDraft] = useState<Draft | null>(null);
  function finish(path: string) {
    try {
      sessionStorage.removeItem(key);
    } catch {
      /* Storage may be blocked. */
    }
    location.replace(path);
  }
  const { error, pending, run, setError } = useRequest(({ code }) => {
    // A previous submission may have committed before the browser lost the response.
    if (code === "MEMBERSHIP_EXISTS") finish("/dashboard");
  });
  const step = useSearchParams().get("step");
  const second = step === "celebrations";
  const ready = draft !== null;
  const needsDetails = second && draft !== null && !detailsSchema.safeParse(draft.details).success;
  useEffect(() => {
    if (needsDetails) window.history.replaceState(null, "", "/onboarding?step=details");
  }, [needsDetails]);
  useEffect(() => {
    let saved = empty;
    try {
      const parsed = draftSchema.safeParse(JSON.parse(sessionStorage.getItem(key) ?? "null"));
      if (parsed.success) saved = parsed.data;
    } catch {
      /* In-memory drafts still work if storage is blocked. */
    }
    queueMicrotask(() => setDraft(saved));
  }, [key]);
  useEffect(() => {
    const h = Array.from(document.querySelectorAll("h1")).find((el) => el.offsetHeight > 0);
    if (h) {
      h.tabIndex = -1;
      h.style.outline = "none";
      h.focus({ preventScroll: true });
    }
    window.scrollTo(0, 0);
  }, [step, ready]);
  function update(next: Draft) {
    setDraft(next);
    try {
      sessionStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* Storage may be blocked. */
    }
  }
  function go(next: string) {
    setError("");
    window.history.pushState({ wedoraFrom: step ?? "" }, "", "/onboarding?step=" + next);
  }
  function back(previous = "") {
    setError("");
    if (window.history.state?.wedoraFrom === previous) window.history.back();
    else window.history.replaceState(null, "", previous ? "/onboarding?step=" + previous : "/onboarding");
  }
  const details = draft?.details ?? empty.details;
  async function create() {
    if (!draft) return;
    const result = await run("weddings", { ...details, events: draft.events });
    if (result) finish("/onboarding?step=created");
  }
  const title = (
    <>
      <h1 className={heading}>Tell us about your wedding</h1>
      <p className="mt-1.5 mb-5 text-on-surface-muted md:mb-6">
        <span className="md:hidden">You can update these details anytime later.</span>
        <span className="hidden md:inline">
          You will be set as the wedding Admin and can edit any of these details later.
        </span>
      </p>
    </>
  );
  return (
    <div className="flex min-h-dvh flex-col wrap-anywhere">
      {step === "join" ? (
        <PasteLink profile={profile} back={() => back()} />
      ) : step !== "details" && step !== "celebrations" ? (
        <Welcome profile={profile} go={go} />
      ) : !draft || needsDetails ? (
        <p role="status" className="p-6">
          Loading wedding details…
        </p>
      ) : (
        <>
          <Top>
            <span className="md:hidden">Step {second ? 2 : 1} of 2</span>
            <span className="hidden md:inline">
              {second ? details.name : "Signed in as " + profile.name.split(" ")[0]}
            </span>
          </Top>
          <main
            className={
              "mx-auto w-full px-4 py-6 md:px-6 md:py-10 " + (second ? "max-w-[1040px]" : "max-w-[1120px]")
            }
          >
            <div
              className={"mb-5 items-center gap-2 md:mb-8 md:flex md:gap-4 " + (second ? "hidden" : "flex")}
            >
              {["Wedding details", "Celebrations"].map((label, index) => {
                const active = Number(second) === index;
                return (
                  <div
                    key={label}
                    aria-current={active ? "step" : undefined}
                    className={
                      "flex items-center gap-2 rounded-full px-2.5 py-1 text-label-md md:bg-transparent md:p-0 " +
                      (active ? "bg-sage-tint md:text-label-lg" : "bg-warm-surface text-on-surface-muted")
                    }
                  >
                    {index === 1 && <span className="mr-2 hidden w-8 border-t border-outline md:block" />}
                    <span
                      className={
                        "hidden size-6 place-items-center rounded-full text-label-md md:grid " +
                        (active
                          ? "bg-primary text-white"
                          : second
                            ? "bg-sage-tint text-primary"
                            : "border border-outline bg-warm-surface")
                      }
                    >
                      {!active && second ? <Icon name="check" size={16} /> : index + 1}
                    </span>
                    <span>
                      <span className="hidden md:inline">Step {index + 1} of 2 — </span>
                      <span className="md:hidden">{index + 1}. </span>
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>
            {second ? (
              <>
                <h1 className={heading}>Which celebrations are you planning?</h1>
                <p className="mt-1 mb-5 text-on-surface-muted md:mt-2 md:mb-8 md:text-body-lg">
                  Choose your wedding events.{" "}
                  <span className="hidden md:inline">You can always add or change them later.</span>
                  <span className="md:hidden">Dates, times and venues can be added later.</span>
                </p>
                <SelectEvents
                  events={draft.events}
                  custom={draft.custom ?? ""}
                  onChange={(events, custom) => update({ ...draft, events, custom })}
                  onBack={() => back("details")}
                  submit={create}
                  pending={pending}
                  error={error}
                />
              </>
            ) : (
              <div className="grid gap-8 md:grid-cols-[1.43fr_1fr]">
                <div>
                  <div className="md:hidden">{title}</div>
                  <section className={panel + " p-5 md:p-8"}>
                    <div className="hidden md:block">{title}</div>
                    <DetailsForm
                      value={details}
                      personalized={draft.personalized}
                      onChange={(details, personalized) => update({ ...draft, details, personalized })}
                      onBack={() => back()}
                      onNext={(details) => {
                        update({ ...draft, details });
                        go("celebrations");
                      }}
                    />
                  </section>
                </div>
                <aside className="hidden md:block">
                  <div className={panel + " p-3"}>
                    <Image alt="" src={couple} className="aspect-[4/3] w-full rounded-md object-cover" />
                  </div>
                  <div className="mt-5 rounded-md border border-outline bg-warm-surface p-5 text-body-sm">
                    <h2 className="mb-2 text-label-md text-primary">Private by default</h2>Only the family
                    members you invite can view your planning workspace. Your wedding website stays private
                    until you choose to share it.
                  </div>
                </aside>
              </div>
            )}
          </main>
        </>
      )}
    </div>
  );
}
