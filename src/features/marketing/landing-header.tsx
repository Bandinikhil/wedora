import { AccessButton, MobileNavigation } from "./landing-interactions";

const navigation = [
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#demo-preview", label: "Demo" },
] as const;

const navigationLink =
  "focus-ring transition-state inline-flex min-h-control items-center rounded-control text-label-lg text-on-surface-muted hover:text-on-surface";

export function LandingHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-outline bg-canvas">
      <a
        href="#main-content"
        className="focus-ring sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus:rounded-control focus:bg-surface focus:px-4 focus:py-3"
      >
        Skip to content
      </a>
      <div className="mx-auto flex max-w-content items-center justify-between gap-2 px-gutter-md py-3 lg:gap-gutter-lg lg:px-gutter-lg lg:py-4">
        <a
          href="#main-content"
          className="focus-ring flex min-h-control min-w-0 items-center gap-2 rounded-control lg:gap-2.5"
        >
          <span aria-hidden="true" className="inline-flex size-8 shrink-0 items-center justify-center rounded-control bg-primary font-display text-headline-sm text-on-primary">
            M
          </span>
          <span className="font-display text-headline-md lg:text-headline-lg">
            Make My Marriage
          </span>
        </a>
        <nav aria-label="Primary" className="hidden shrink-0 items-center gap-gutter-lg lg:flex">
          {navigation.map(({ href, label }) => (
            <a key={href} href={href} className={navigationLink}>{label}</a>
          ))}
          <AccessButton appearance="text">Sign in</AccessButton>
          <AccessButton className="whitespace-nowrap">Create your wedding</AccessButton>
        </nav>
        <div className="flex shrink-0 items-center gap-2 lg:hidden">
          <AccessButton appearance="text" className="px-2 sm:px-3">Sign in</AccessButton>
          <MobileNavigation links={navigation} />
        </div>
      </div>
    </header>
  );
}

export function LandingFooter() {
  return (
    <footer className="border-t border-outline bg-canvas px-gutter-md py-6 text-center lg:bg-warm-surface lg:px-0 lg:py-5 lg:text-left">
      <div className="mx-auto flex max-w-content flex-col items-center justify-between gap-4 lg:flex-row lg:px-gutter-lg">
        <p className="text-body-sm text-on-surface-muted">
          <span className="lg:hidden">Make My Marriage · Collaborative wedding planning</span>
          <span className="hidden lg:inline">Make My Marriage · Calm, collaborative Indian wedding planning</span>
        </p>
        <nav aria-label="Footer" className="hidden items-center gap-gutter-lg lg:flex">
          {navigation.slice(0, 2).map(({ href, label }) => (
            <a key={href} href={href} className={navigationLink}>{label}</a>
          ))}
          <AccessButton appearance="text">Sign in with Google</AccessButton>
        </nav>
      </div>
    </footer>
  );
}
