import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import avatar from "./assets/nikhil-priya.webp";
import { LandingIcon, type LandingIconName } from "./landing-icon";

const previewItems = [
  ["dashboard", "Dashboard"],
  ["event", "Events (5)"],
  ["group", "Guests & RSVP"],
  ["account_balance_wallet", "Budget & Expenses"],
  ["language", "Wedding Website"],
] as const satisfies ReadonlyArray<readonly [LandingIconName, string]>;

const compactMetrics = [
  {
    title: "Central guests",
    compactTitle: "Guests",
    value: "240 records",
    detail: "Wedding: 120 confirmed (185 attendees)",
  },
  {
    title: "Recorded spending",
    compactTitle: "Spent",
    value: "₹9,20,000",
    detail: "of ₹15,00,000 overall budget",
  },
] as const;

const metrics = [
  ...compactMetrics,
  {
    title: "Tasks & Vendors",
    value: "15 / 24 tasks",
    detail: "5 vendors booked · 3 shortlisted",
  },
] as const;

const ceremonies = [
  { title: "Haldi & Mehndi", date: "12 Feb 2027", tone: "champagne" },
  { title: "Sangeet Evening", date: "13 Feb 2027", tone: "lavender" },
  { title: "Wedding & Reception", date: "14–15 Feb", tone: "rose" },
] as const;

const budget = [
  { title: "Venue & Catering", value: "₹5,70,000", bar: "w-3/5 bg-primary" },
  {
    title: "Decor, Photography & Other",
    value: "₹3,50,000",
    bar: "w-2/5 bg-champagne",
  },
];

function CoupleSummary() {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <Image
        src={avatar}
        alt=""
        width={36}
        height={36}
        className="size-9 shrink-0 rounded-full border border-outline object-cover"
      />
      <div>
        <p className="text-title-md lg:text-label-md">Nikhil &amp; Priya</p>
        <p className="text-body-sm text-on-surface-muted">
          <time dateTime="2027-02-14">14 Feb 2027</time> · 66 days
        </p>
      </div>
    </div>
  );
}

function CompactPreview() {
  return (
    <Card padding="compact" className="flex flex-col gap-4 lg:hidden">
      <div className="flex items-center justify-between gap-2 border-b border-outline pb-3">
        <CoupleSummary />
        <Badge tone="sage" className="shrink-0">Demo</Badge>
      </div>
      <dl className="grid grid-cols-2 gap-3">
        {compactMetrics.map((metric) => (
          <div key={metric.title} className="rounded-control border border-outline bg-canvas p-3">
            <dt className="text-label-md text-on-surface-muted">
              {metric.compactTitle}
            </dt>
            <dd className="mt-0.5 text-title-md tabular-nums">{metric.value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function DesktopPreview() {
  return (
    <div
      id="sample-wedding"
      tabIndex={-1}
      className="focus-ring hidden scroll-mt-24 rounded-lg border border-outline bg-canvas lg:grid lg:grid-cols-12"
    >
      <div className="col-span-3 flex flex-col justify-between gap-6 rounded-l-lg border-r border-outline bg-warm-surface p-5">
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-display text-headline-sm">Nikhil&apos;s Marriage</p>
            <Badge tone="sage">Demo</Badge>
          </div>
          <ul className="flex flex-col gap-1">
            {previewItems.map(([icon, label]) => (
              <li
                key={label}
                className={`flex items-center gap-2.5 rounded-control px-3 py-2 text-label-lg ${icon === "dashboard" ? "bg-sage-tint" : "text-on-surface-muted"}`}
              >
                <LandingIcon name={icon} className={icon === "dashboard" ? "text-lg text-primary" : "text-lg"} />
                {label}
              </li>
            ))}
          </ul>
        </div>
        <div className="border-t border-outline pt-4">
          <CoupleSummary />
        </div>
      </div>

      <div className="col-span-9 flex min-w-0 flex-col gap-6 p-6">
        <dl className="grid grid-cols-3 gap-gutter-md">
          {metrics.map(({ title, value, detail }) => (
            <Card key={title} padding="compact" className="flex flex-col gap-1">
              <dt className="text-label-md text-on-surface-muted">{title}</dt>
              <dd className="text-headline-md tabular-nums">{value}</dd>
              <dd className="text-body-sm text-on-surface-muted tabular-nums">{detail}</dd>
            </Card>
          ))}
        </dl>

        <div className="grid grid-cols-2 gap-gutter-md">
          <Card padding="compact">
            <h3 className="text-title-md">Ceremony schedule</h3>
            <ul className="mt-3 flex flex-col gap-2">
              {ceremonies.map(({ title, date, tone }) => (
                <li key={title} className="flex items-center justify-between gap-2 border-b border-outline py-1.5 last:border-0">
                  <span>{title}</span>
                  <Badge tone={tone} className="shrink-0 whitespace-nowrap py-0.5!">{date}</Badge>
                </li>
              ))}
            </ul>
          </Card>

          <Card padding="compact">
            <h3 className="text-title-md">Budget by category</h3>
            <dl className="mt-3 flex flex-col gap-2.5">
              {budget.map(({ title, value, bar }) => (
                <div key={title}>
                  <div className="flex items-baseline justify-between gap-2 text-body-sm">
                    <dt>{title}</dt>
                    <dd className="shrink-0 font-medium tabular-nums">{value}</dd>
                  </div>
                  <div aria-hidden="true" className="mt-2 h-2 overflow-hidden rounded-full bg-warm-surface">
                    <div className={`h-full rounded-full ${bar}`} />
                  </div>
                </div>
              ))}
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}

export function WorkspacePreview() {
  return (
    <section
      id="demo-preview"
      aria-labelledby="demo-heading"
      tabIndex={-1}
      className="scroll-mt-24 border-y border-outline bg-warm-surface py-8 lg:py-section"
    >
      <div className="mx-auto flex max-w-content flex-col gap-5 px-gutter-md lg:gap-gutter-lg lg:px-gutter-lg">
        <div className="flex justify-between gap-gutter-md">
          <div className="flex flex-col gap-1.5 lg:gap-2">
            <p className="text-label-md text-primary">Workspace preview</p>
            <h2 id="demo-heading" className="font-display text-display-md-mobile lg:text-display-md">
              <span className="lg:hidden">Nikhil&apos;s Marriage workspace</span>
              <span className="hidden lg:inline">A modern studio for planning your wedding together</span>
            </h2>
          </div>
          <div className="hidden shrink-0 self-start lg:block">
            <ButtonLink variant="secondary" href="#sample-wedding">
              Explore Nikhil&apos;s Marriage
              <LandingIcon name="arrow_forward" className="text-lg" />
            </ButtonLink>
          </div>
        </div>
        <CompactPreview />
        <DesktopPreview />
      </div>
    </section>
  );
}
