import React from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/shared/ThemeToggle";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-surface px-4 py-6">
      <div className="flex justify-end max-w-5xl w-full mx-auto">
        <ThemeToggle />
      </div>
      <div className="flex-1 flex flex-col justify-center items-center py-6">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <Link
              href="/"
              className="text-2xl font-semibold text-primary tracking-tight hover:opacity-90 inline-block"
            >
              FollowWise
            </Link>
          </div>
          <div className="bg-card rounded-xl border border-border p-6 sm:p-8">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
