import Link from "next/link";
import { AppIcon } from "@/components/shared/AppIcon";
import { ThemeToggle } from "@/components/shared/ThemeToggle";

export default function Home() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="sticky top-0 z-30 bg-background/95 backdrop-blur border-b border-border">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 text-lg font-semibold text-foreground tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
          >
            <span className="h-7 w-7 rounded-md bg-primary text-primary-foreground flex items-center justify-center shrink-0">
              <AppIcon icon="building" className="h-4 w-4" />
            </span>
            <span>FollowWise</span>
          </Link>
          <nav aria-label="Landing actions" className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            <Link
              href="/login"
              className="inline-flex items-center justify-center min-h-[44px] h-11 px-4 rounded-lg border border-border bg-card text-foreground hover:bg-muted text-sm font-medium transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center justify-center min-h-[44px] h-11 px-4 rounded-lg bg-primary text-primary-foreground hover:bg-indigo-hover text-sm font-medium transition-colors"
            >
              Create an account
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="border-b border-border py-14 md:py-20">
          <div className="max-w-[1160px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <h1 className="text-3xl sm:text-4xl lg:text-[42px] lg:leading-[1.15] font-semibold text-foreground tracking-tight">
                Calm, reliable tracking for small businesses
              </h1>
              <p className="text-base sm:text-lg text-muted-foreground max-w-prose leading-relaxed">
                See who is late and what is due in seconds. Built from fixed,
                tested blocks for rent collection, client documents, and class
                tuition.
              </p>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                <Link
                  href="/register"
                  className="inline-flex items-center justify-center min-h-[44px] h-11 px-6 rounded-lg bg-primary text-primary-foreground hover:bg-indigo-hover font-medium transition-colors"
                >
                  Create an account
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center min-h-[44px] h-11 px-6 rounded-lg border border-border bg-card text-foreground hover:bg-muted font-medium transition-colors"
                >
                  Sign in
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-xl border border-border bg-surface p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-9 w-9 rounded-lg bg-indigo-soft text-primary flex items-center justify-center shrink-0">
                      <AppIcon icon="building" className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-foreground truncate">
                        Oak Street Rentals
                      </div>
                      <div className="text-xs text-muted-foreground">
                        November rent cycle
                      </div>
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="text-sm font-semibold text-foreground">
                      $4,400.00
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Expected
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3.5 py-2.5">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-foreground truncate">
                        Elena Rostova
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Unit 2B, due Nov 1
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-medium text-foreground tabular-nums">
                        $1,450.00
                      </span>
                      <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                        Paid
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3.5 py-2.5">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-foreground truncate">
                        Marcus Vance
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Unit 4A, due Nov 1
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-medium text-foreground tabular-nums">
                        $1,600.00
                      </span>
                      <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-amber-500/10 text-amber-700 dark:text-amber-400">
                        Due soon
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3.5 py-2.5">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-foreground truncate">
                        Priya Nair
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Unit 1C, 3 days overdue
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-medium text-foreground tabular-nums">
                        $1,350.00
                      </span>
                      <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-rose-500/10 text-rose-700 dark:text-rose-400">
                        Overdue
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="templates-heading"
          className="max-w-[1160px] mx-auto px-4 sm:px-6 py-14 space-y-6"
        >
          <div className="space-y-1">
            <h2
              id="templates-heading"
              className="text-xl font-semibold text-foreground tracking-tight"
            >
              Ready-to-use templates
            </h2>
            <p className="text-sm text-muted-foreground">
              Start with a tested template or describe your business to generate
              one.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-surface border border-border rounded-xl p-6 space-y-3">
              <div className="h-10 w-10 rounded-lg bg-indigo-soft text-primary flex items-center justify-center">
                <AppIcon icon="building" className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-foreground">
                Rental Property Manager
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Track monthly rent charges, record payments, manage late fees,
                and follow up with tenants using polite reminders.
              </p>
            </div>
            <div className="bg-surface border border-border rounded-xl p-6 space-y-3">
              <div className="h-10 w-10 rounded-lg bg-indigo-soft text-primary flex items-center justify-center">
                <AppIcon icon="file-text" className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-foreground">
                Client Document Tracker
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Assign document checklists to clients, review uploaded files,
                track expiry dates, and spot missing items at a glance.
              </p>
            </div>
            <div className="bg-surface border border-border rounded-xl p-6 space-y-3">
              <div className="h-10 w-10 rounded-lg bg-indigo-soft text-primary flex items-center justify-center">
                <AppIcon icon="graduation-cap" className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-foreground">
                Tutor / Class Manager
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Organize students and class groups, automate monthly tuition
                tracking, and collect enrollment documents in one place.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-background border-t border-border">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
          <span>FollowWise</span>
          <div className="flex items-center gap-6">
            <Link
              href="/privacy"
              className="hover:text-primary min-h-[44px] inline-flex items-center"
            >
              Privacy Policy
            </Link>
            <Link
              href="/terms"
              className="hover:text-primary min-h-[44px] inline-flex items-center"
            >
              Terms of Service
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
