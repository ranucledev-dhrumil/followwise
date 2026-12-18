"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-screen bg-surface flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-card border border-subtle rounded-lg p-6 text-center space-y-4">
          <h1 className="text-xl font-semibold text-ink">
            Something went wrong
          </h1>
          <p className="text-sm text-ink-muted">
            An unexpected error occurred. Please try again.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center justify-center rounded-md bg-primary hover:bg-indigo-hover text-primary-foreground text-sm font-medium px-4 min-h-[44px] h-11"
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
