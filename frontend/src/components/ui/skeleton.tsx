import React from "react";
import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      data-testid="skeleton"
      className={cn("animate-pulse rounded bg-subtle dark:bg-slate-800", className)}
    />
  );
}
