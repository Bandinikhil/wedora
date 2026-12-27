import Image from "next/image";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import couple from "./assets/wedding-couple.webp";
import stationery from "./assets/wedding-stationery.webp";
import { LandingFooter, LandingHeader } from "./landing-header";
import { LandingIcon, type LandingIconName } from "./landing-icon";
import { WorkspacePreview } from "./workspace-preview";

const contentWidth = "mx-auto max-w-content px-gutter-md lg:px-gutter-lg";
const sectionHeading = "font-display text-display-md-mobile lg:text-display-md";

const features = [
  {
    icon: "group",
    tone: "bg-sage-tint text-primary",
    title: "One guest list, per-event RSVPs",
    description:
      "Keep a single guest directory and assign families to Haldi, Mehndi, Sangeet, Wedding, or Reception with independent RSVP counts.",
    mobileTitle: "Event-specific RSVPs",
    mobileDescription:
      "Assign guests from one central list to Haldi, Mehndi, Sangeet, Wedding, and Reception.",
  },
  {
    icon: "account_balance_wallet",
    tone: "bg-champagne",
    title: "Clear INR budgets & vendor records",
    description:
      "Track quotes, advances, receipts, and category spending in INR lakh grouping. See shopping estimates and actual payments separately.",
    mobileTitle: "INR budgets & vendors",
    mobileDescription: "Track quotes, advances, and category spending in INR lakh grouping.",
  },
  {
    icon: "checklist",
    tone: "bg-rose-tint",
    title: "Family tasks & shopping lists",
    description:
      "Assign tasks to family members with due dates. Keep wedding shopping organized in its own list.",
    mobileTitle: "Automatic wedding website",
    mobileDescription: "Share invitations, RSVPs, and QR photo upload links guests can open without signing in.",
  },
] satisfies ReadonlyArray<{
  icon: LandingIconName;
  tone: string;
  title: string;
  description: string;
  mobileTitle: string;
  mobileDescription: string;
}>;

const steps = [
  {
    title: "Create your wedding",
    description:
      "Sign in with your email, add couple names and an optional date, and get your default events and public website link.",
    mobileDescription: "Sign in with your email and set up your couple workspace and wedding website.",
  },
  {
    title: "Plan together",
    description:
      "Invite parents, siblings, and coordinators by email. Manage guests, vendors, tasks, and private documents in one shared space.",
    mobileDescription: "Invite family collaborators to manage guests, tasks, shopping, and vendors.",
  },
  {
    title: "Share with guests",
    description:
      "Publish digital invitations, event-specific RSVP links, and QR photo upload pages guests can open without an account.",
    mobileDescription: "Publish your invitation, event schedule, and private QR photo upload link.",
  },
];

function ResponsiveCopy({ mobile, desktop }: { mobile: string; desktop: string }) {
  return (
    <>
      <span className="lg:hidden">{mobile}</span>
      <span className="hidden lg:inline">{desktop}</span>
    </>
  );
}

type LandingPageProps = {
  user: { name: string; email: string } | null;
};

function Hero({ user }: LandingPageProps) {
  return (
    <section aria-labelledby="hero-heading" className={`${contentWidth} grid gap-5 py-8 lg:grid-cols-2 lg:items-center lg:gap-gutter-xl lg:py-section`}>
      <div className="flex flex-col gap-5 lg:gap-gutter-lg">
        <p className="inline-flex items-center gap-2 self-start rounded-full border border-champagne-gold bg-warm-surface px-3 py-1 text-label-md text-primary-hover">
          <LandingIcon name="verified_user" className="text-base text-primary" />
          <ResponsiveCopy
            mobile="Private-by-default planning"
            desktop="Private-by-default Indian wedding workspace"
          />
        </p>
        <h1 id="hero-heading" className="font-display text-display-lg-mobile text-balance lg:text-display-lg">
          Every detail, beautifully together.
        </h1>
        <p className="max-w-prose text-body-md text-pretty text-on-surface-muted lg:text-body-lg">
          <ResponsiveCopy
            mobile="Plan every Indian wedding ceremony together, from Haldi and Mehndi guest lists to INR budgets and a shareable wedding website."
            desktop="Plan every ceremony from Haldi and Mehndi to Sangeet and Reception in one calm workspace. Invite family collaborators, track event-specific RSVPs, manage INR budgets, and publish a timeless wedding website for your guests."
          />
        </p>
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center lg:gap-gutter-md lg:pt-2">
          {user ? (
            <>
              <ButtonLink href="/dashboard">Open workspace</ButtonLink>
              <p className="min-w-0 wrap-anywhere text-on-surface-muted">
                Signed in as <strong className="font-medium text-on-surface">{user.name}</strong> ({user.email})
              </p>
            </>
          ) : (
            <ButtonLink href="/sign-in?mode=signup" className="lg:px-6">Create your wedding</ButtonLink>
          )}
          <ButtonLink href="#demo-preview" variant="secondary" className="min-h-11.5! lg:px-6">
            Explore demo
          </ButtonLink>
        </div>
        <p className="hidden text-body-sm text-on-surface-muted lg:block">
          Email sign-in for family planners · Wedding guests can visit without an account
        </p>
      </div>

      <div className="mt-2 rounded-md border border-outline bg-surface p-2 lg:mt-0 lg:rounded-lg lg:p-3">
        <Image
          src={couple}
          alt="Indian couple walking together in a sunlit heritage courtyard dressed in ivory and sage"
          preload
          sizes="(min-width: 1200px) 534px, (min-width: 1024px) calc((100vw - 132px) / 2), calc(100vw - 50px)"
          className="aspect-[4/3] w-full rounded-control object-cover lg:rounded-md"
        />
      </div>
    </section>
  );
}

function Features() {
  return (
    <section
      id="features"
      tabIndex={-1}
      aria-labelledby="features-heading"
      className={`${contentWidth} flex scroll-mt-24 flex-col gap-4 py-8 lg:gap-gutter-xl lg:py-section`}
    >
      <div className="flex flex-col gap-2 lg:max-w-[40rem]">
        <p className="hidden text-label-md text-primary lg:block">Designed for Indian weddings</p>
        <h2 id="features-heading" className={sectionHeading}>
          <ResponsiveCopy
            mobile="Calm planning for every ceremony"
            desktop="One central wedding, every detail connected"
          />
        </h2>
      </div>
      <div className="grid gap-4 md:grid-cols-3 lg:gap-gutter-lg">
        {features.map(({ icon, tone, title, description, mobileTitle, mobileDescription }) => (
          <Card key={title} className="flex flex-col gap-2 max-sm:p-5 lg:gap-3">
            <div aria-hidden="true" className={`hidden size-10 items-center justify-center rounded-control lg:flex ${tone}`}>
              <LandingIcon name={icon} className="text-xl" />
            </div>
            <h3 className="text-title-md">
              <ResponsiveCopy mobile={mobileTitle} desktop={title} />
            </h3>
            <p className="text-body-md text-pretty text-on-surface-muted">
              <ResponsiveCopy mobile={mobileDescription} desktop={description} />
            </p>
          </Card>
        ))}
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section
      id="how-it-works"
      tabIndex={-1}
      aria-labelledby="steps-heading"
      className="scroll-mt-24 border-t border-outline bg-surface py-8 lg:py-section"
    >
      <div className={`${contentWidth} flex flex-col gap-4 lg:gap-gutter-xl`}>
        <div className="flex flex-col gap-2">
          <p className="hidden text-label-md text-primary lg:block">How it works</p>
          <h2 id="steps-heading" className={sectionHeading}>
            <ResponsiveCopy mobile="Three quiet steps" desktop="Three quiet steps from setup to celebration" />
          </h2>
        </div>
        <ol className="grid gap-3 md:grid-cols-3 lg:gap-gutter-lg">
          {steps.map(({ title, description, mobileDescription }, index) => (
            <li key={title} className="flex flex-col gap-1 rounded-md border border-outline bg-canvas p-4 lg:gap-2 lg:p-6">
              <span aria-hidden="true" className="hidden text-label-md text-primary lg:block">
                Step {index + 1}
              </span>
              <h3 className="text-label-md text-primary max-lg:leading-6 lg:text-title-md lg:text-on-surface">
                <span aria-hidden="true" className="lg:hidden">{index + 1}. </span>
                {title}
              </h3>
              <p className="text-body-sm text-on-surface-muted lg:text-body-md">
                <ResponsiveCopy mobile={mobileDescription} desktop={description} />
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function WeddingWebsite({ signedIn }: { signedIn: boolean }) {
  return (
    <section aria-labelledby="website-heading" className="border-t border-outline bg-warm-surface py-8 lg:border-t-0 lg:bg-canvas lg:py-section">
      <div className={`${contentWidth} grid gap-4 lg:grid-cols-2 lg:items-center lg:gap-gutter-xl`}>
        <div className="rounded-md lg:rounded-lg lg:border lg:border-outline lg:bg-surface lg:p-3">
          <Image
            src={stationery}
            alt="Handmade ivory wedding invitation stationery with botanical sprigs"
            sizes="(min-width: 1200px) 534px, (min-width: 1024px) calc((100vw - 132px) / 2), calc(100vw - 32px)"
            className="aspect-video w-full rounded-md border border-outline object-cover lg:border-0"
          />
        </div>
        <div className="flex flex-col gap-4">
          <p className="hidden text-label-md text-primary lg:block">Automatic public wedding website</p>
          <h2 id="website-heading" className={sectionHeading}>
            <ResponsiveCopy mobile="Ready to begin?" desktop="A stationery-inspired site at /w/your-names" />
          </h2>
          <p className="hidden max-w-prose text-body-lg text-on-surface-muted lg:block">
            Publish the events, venues, photos, and YouTube live streams you want guests
            to see on a mobile-friendly site. Your planning workspace and budgets stay private.
          </p>
          <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
            {!signedIn && <ButtonLink href="/sign-in?mode=signup">Create your wedding</ButtonLink>}
            <a href="#demo-preview" className="focus-ring transition-state hidden min-h-control items-center gap-2 rounded-control px-2 text-label-lg text-primary hover:text-primary-hover lg:inline-flex">
              Explore demo
              <LandingIcon name="arrow_forward" className="text-lg" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

export function LandingPage({ user }: LandingPageProps) {
  return (
    <>
      <LandingHeader signedIn={!!user} />
      <main id="main-content" tabIndex={-1} className="scroll-mt-24">
        <Hero user={user} />
        <WorkspacePreview />
        <Features />
        <HowItWorks />
        <WeddingWebsite signedIn={!!user} />
      </main>
      <LandingFooter signedIn={!!user} />
    </>
  );
}
