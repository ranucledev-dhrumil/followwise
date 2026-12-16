import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const isDev = process.env.NODE_ENV !== "production";
const scriptSrc = isDev
  ? "'self' 'unsafe-inline' 'unsafe-eval'"
  : "'self' 'unsafe-inline'";
const connectSrc = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim()
  ? "'self' https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://*.ingest.de.sentry.io"
  : "'self'";

const cspHeader = [
  "default-src 'self'",
  `script-src ${scriptSrc}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  `connect-src ${connectSrc}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const baseHeaders = [
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "Content-Security-Policy",
    value: cspHeader,
  },
];

if (process.env.VERCEL && !process.env.BACKEND_API_URL?.trim()) {
  throw new Error("BACKEND_API_URL environment variable must be set when deploying on Vercel");
}

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    const backendUrl = process.env.BACKEND_API_URL || "http://localhost:8080";
    return [
      {
        source: "/api/:path*",
        destination: `${backendUrl}/api/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        // Recovery routes only: no-referrer
        source: "/:path(verify-email|reset-password)",
        headers: [
          ...baseHeaders,
          {
            key: "Referrer-Policy",
            value: "no-referrer",
          },
        ],
      },
      {
        // All other routes: strict-origin-when-cross-origin
        source: "/((?!verify-email|reset-password).*)",
        headers: [
          ...baseHeaders,
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  sourcemaps: { disable: true },
  telemetry: false,
  silent: true,
});
