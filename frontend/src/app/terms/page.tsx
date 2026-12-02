import Link from "next/link";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#F6F7F9] py-10 px-4">
      <main className="max-w-3xl mx-auto bg-white border border-[#E2E5EA] rounded-lg p-6 sm:p-8 space-y-6">
        <div className="rounded-md bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-[#9A6200]">
          Draft for legal review. This document will be finalized before public
          launch.
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-semibold text-[#1B1F27] tracking-tight">
            Terms of Service
          </h1>
          <p className="text-sm text-[#5B6472]">
            Plain-English terms for using the FollowWise workspace platform.
          </p>
        </div>

        <section className="space-y-2 text-sm text-[#1B1F27]">
          <h2 className="text-base font-semibold">1. Your workspace</h2>
          <p className="text-[#5B6472]">
            You are responsible for the accuracy of the charges, payments,
            documents, and recipient email addresses you manage in FollowWise.
          </p>
        </section>

        <section className="space-y-2 text-sm text-[#1B1F27]">
          <h2 className="text-base font-semibold">2. Acceptable use</h2>
          <p className="text-[#5B6472]">
            Use FollowWise only for legitimate small-business rent and document
            tracking. Do not upload unlawful content or send unsolicited bulk
            email.
          </p>
        </section>

        <section className="space-y-2 text-sm text-[#1B1F27]">
          <h2 className="text-base font-semibold">3. Service availability</h2>
          <p className="text-[#5B6472]">
            During private beta, features and limits may evolve as we gather
            feedback from early users.
          </p>
        </section>

        <div className="pt-4 border-t border-[#E2E5EA]">
          <Link
            href="/"
            className="inline-flex items-center min-h-[44px] text-sm font-medium text-[#2F4BC0] hover:underline"
          >
            Back to home
          </Link>
        </div>
      </main>
    </div>
  );
}
