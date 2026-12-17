import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen bg-[#F6F7F9] flex flex-col">
      <header className="bg-white border-b border-[#E2E5EA]">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <span className="text-xl font-semibold text-[#2F4BC0] tracking-tight">
            FollowWise
          </span>
          <nav aria-label="Landing actions" className="flex items-center gap-3">
            <Link
              href="/login"
              className="inline-flex items-center justify-center min-h-[44px] h-11 px-4 rounded-md border border-[#E2E5EA] bg-white text-[#1B1F27] hover:bg-[#F6F7F9] text-sm font-medium"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center justify-center min-h-[44px] h-11 px-4 rounded-md bg-[#2F4BC0] text-white hover:bg-[#253ca0] text-sm font-medium"
            >
              Create an account
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-[1120px] w-full mx-auto px-4 sm:px-6 py-12 space-y-12">
        <section className="bg-white border border-[#E2E5EA] rounded-lg p-8 text-center space-y-6">
          <div className="max-w-2xl mx-auto space-y-3">
            <h1 className="text-3xl sm:text-4xl font-semibold text-[#1B1F27] tracking-tight">
              Calm, reliable tracking for small businesses
            </h1>
            <p className="text-base text-[#5B6472]">
              See who is late and what is due in seconds. Built from fixed,
              tested blocks for rent collection and client document chasing.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Link
              href="/register"
              className="w-full sm:w-auto inline-flex items-center justify-center min-h-[44px] h-11 px-6 rounded-md bg-[#2F4BC0] text-white hover:bg-[#253ca0] font-medium"
            >
              Create an account
            </Link>
            <Link
              href="/login"
              className="w-full sm:w-auto inline-flex items-center justify-center min-h-[44px] h-11 px-6 rounded-md border border-[#E2E5EA] bg-white text-[#1B1F27] hover:bg-[#F6F7F9] font-medium"
            >
              Sign in
            </Link>
          </div>
        </section>

        <section aria-labelledby="templates-heading" className="space-y-4">
          <h2
            id="templates-heading"
            className="text-xl font-semibold text-[#1B1F27]"
          >
            Ready-to-use templates
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white border border-[#E2E5EA] rounded-lg p-6 space-y-2">
              <h3 className="text-lg font-semibold text-[#1B1F27]">
                Rental Property Manager
              </h3>
              <p className="text-sm text-[#5B6472]">
                Track monthly rent charges, record payments, manage late fees,
                and follow up with tenants using polite reminders.
              </p>
            </div>
            <div className="bg-white border border-[#E2E5EA] rounded-lg p-6 space-y-2">
              <h3 className="text-lg font-semibold text-[#1B1F27]">
                Client Document Tracker
              </h3>
              <p className="text-sm text-[#5B6472]">
                Assign document checklists to clients, review uploaded files,
                track expiry dates, and spot missing items at a glance.
              </p>
            </div>
            <div className="bg-white border border-[#E2E5EA] rounded-lg p-6 space-y-2">
              <h3 className="text-lg font-semibold text-[#1B1F27]">
                Tutor / Class Manager
              </h3>
              <p className="text-sm text-[#5B6472]">
                Organize students and class groups, automate monthly tuition
                tracking, and collect enrollment documents in one place.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-white border-t border-[#E2E5EA]">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-[#5B6472]">
          <span>FollowWise</span>
          <div className="flex items-center gap-6">
            <Link
              href="/privacy"
              className="hover:text-[#2F4BC0] min-h-[44px] inline-flex items-center"
            >
              Privacy Policy
            </Link>
            <Link
              href="/terms"
              className="hover:text-[#2F4BC0] min-h-[44px] inline-flex items-center"
            >
              Terms of Service
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
