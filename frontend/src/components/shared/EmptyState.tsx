"use client";

import React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

interface EmptyStateAction {
  label: string;
  href?: string;
  onClick?: () => void;
}

interface EmptyStateProps {
  icon: React.ReactNode;
  message: string;
  action?: EmptyStateAction;
}

export function EmptyState({ icon, message, action }: EmptyStateProps) {
  return (
    <div className="bg-card rounded-lg border border-subtle p-8 text-center space-y-4">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-surface text-ink-muted">
        {icon}
      </div>
      <p className="text-sm text-ink-muted max-w-sm mx-auto">{message}</p>
      {action &&
        (action.href ? (
          <Link
            href={action.href}
            className="inline-flex items-center justify-center rounded-md bg-primary hover:bg-indigo-hover text-primary-foreground text-sm font-medium px-4 min-h-[44px] h-11 transition-colors"
          >
            {action.label}
          </Link>
        ) : (
          <Button
            type="button"
            onClick={action.onClick}
            className="min-h-[44px] h-11 bg-primary hover:bg-indigo-hover text-primary-foreground"
          >
            {action.label}
          </Button>
        ))}
    </div>
  );
}
