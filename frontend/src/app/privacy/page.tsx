import Link from "next/link";
import { getSupportEmail } from "@/lib/support";

export default function PrivacyPage() {
  const supportEmail = getSupportEmail();
  return (
    <div className="min-h-screen bg-surface py-10 px-4">
      <main className="max-w-3xl mx-auto bg-card border border-subtle rounded-lg p-6 sm:p-8 space-y-6">
        <div className="rounded-md bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-[#9A6200] dark:bg-amber-500/15 dark:border-amber-500/30 dark:text-amber-300">
          Draft for legal review. This document will be finalized before public
          launch.
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-semibold text-ink tracking-tight">
            Privacy Policy
          </h1>
          <p className="text-sm text-ink-muted">
            Plain-English summary of how FollowWise handles your workspace
            information.
          </p>
        </div>

        <section className="space-y-2 text-sm text-ink">
          <h2 className="text-base font-semibold">1. Information we store</h2>
          <p className="text-ink-muted">
            We store your account email, workspace and app configuration, and
            the tenant, client, ledger, and document records you enter.
          </p>
        </section>

        <section className="space-y-2 text-sm text-ink">
          <h2 className="text-base font-semibold">2. How we use data &amp; cookies</h2>
          <p className="text-ink-muted">
            Data is used solely to operate your management workspace, stream
            uploaded documents securely, and send reminders you opt into. We use
            a single strictly necessary <code className="text-xs">HttpOnly</code>{" "}
            session cookie for authentication and do not use advertising or
            analytics cookies.
          </p>
        </section>

        <section className="space-y-2 text-sm text-ink">
          <h2 className="text-base font-semibold">3. Sub-processors &amp; region</h2>
          <p className="text-ink-muted">
            Application data and files are hosted in the United States using
            the following infrastructure providers:
          </p>
          <ul className="list-disc pl-5 text-ink-muted space-y-1">
            <li>
              <strong>Supabase</strong> — PostgreSQL database and private
              document object storage
            </li>
            <li>
              <strong>Render</strong> — Backend API and reminder scheduler
            </li>
            <li>
              <strong>Vercel</strong> — Web frontend hosting
            </li>
            <li>
              <strong>Brevo</strong> — Transactional and reminder email delivery
            </li>
          </ul>
        </section>

        <section className="space-y-2 text-sm text-ink">
          <h2 className="text-base font-semibold">4. Security &amp; retention</h2>
          <p className="text-ink-muted">
            Every query is scoped to your workspace and app. Document downloads
            are streamed through the backend without exposing storage URLs.
            Workspace records and uploaded documents are retained while your
            workspace is active, and purged when you delete a document version
            or delete the workspace.
          </p>
        </section>

        <section className="space-y-2 text-sm text-ink">
          <h2 className="text-base font-semibold">5. Export, deletion &amp; contact</h2>
          <p className="text-ink-muted">
            Workspace owners can export all workspace records as JSON or
            permanently delete their workspace (removing all database rows and
            uploaded files) directly from the workspace page. For privacy
            requests or questions, contact{" "}
            <a
              href={`mailto:${supportEmail}`}
              className="text-primary hover:underline"
            >
              {supportEmail}
            </a>
            .
          </p>
        </section>

        <div className="pt-4 border-t border-subtle">
          <Link
            href="/"
            className="inline-flex items-center min-h-[44px] text-sm font-medium text-primary hover:underline"
          >
            Back to home
          </Link>
        </div>
      </main>
    </div>
  );
}
