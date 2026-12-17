import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";

describe("ProxyCsp", () => {
  it("proxyGeneratesUniqueCspNonceWithoutUnsafeInlineScriptSrc", () => {
    const res1 = proxy(new NextRequest("http://localhost:3000/app"));
    const res2 = proxy(new NextRequest("http://localhost:3000/app"));

    const nonce1 = res1.headers.get("x-nonce");
    const nonce2 = res2.headers.get("x-nonce");
    const csp1 = res1.headers.get("Content-Security-Policy") ?? "";
    const csp2 = res2.headers.get("Content-Security-Policy") ?? "";

    expect(nonce1).toBeTruthy();
    expect(nonce2).toBeTruthy();
    expect(nonce1).not.toBe(nonce2);

    const scriptSrc1 =
      csp1
        .split(";")
        .map((s) => s.trim())
        .find((s) => s.startsWith("script-src ")) ?? "";
    const scriptSrc2 =
      csp2
        .split(";")
        .map((s) => s.trim())
        .find((s) => s.startsWith("script-src ")) ?? "";

    expect(scriptSrc1).toContain(`'nonce-${nonce1}'`);
    expect(scriptSrc1).toContain("'strict-dynamic'");
    expect(scriptSrc1).not.toContain("'unsafe-inline'");

    expect(scriptSrc2).toContain(`'nonce-${nonce2}'`);
    expect(scriptSrc2).toContain("'strict-dynamic'");
    expect(scriptSrc2).not.toContain("'unsafe-inline'");
  });
});
