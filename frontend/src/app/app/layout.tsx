"use client";

import React from "react";
import { AuthProvider } from "./auth-provider";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <div className="min-h-screen bg-surface">{children}</div>
    </AuthProvider>
  );
}
