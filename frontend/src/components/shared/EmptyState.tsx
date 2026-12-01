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
    <div className="bg-white rounded-lg border border-[#E2E5EA] p-8 text-center space-y-4">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F6F7F9] text-[#5B6472]">
        {icon}
      </div>
      <p className="text-sm text-[#5B6472] max-w-sm mx-auto">{message}</p>
      {action &&
        (action.href ? (
          <Link
            href={action.href}
            className="inline-flex items-center justify-center rounded-md bg-[#2F4BC0] hover:bg-[#253ca0] text-white text-sm font-medium px-4 min-h-[44px] h-11"
          >
            {action.label}
          </Link>
        ) : (
          <Button
            type="button"
            onClick={action.onClick}
            className="min-h-[44px] h-11 bg-[#2F4BC0] hover:bg-[#253ca0] text-white"
          >
            {action.label}
          </Button>
        ))}
    </div>
  );
}
