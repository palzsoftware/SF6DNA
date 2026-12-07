import type { NextConfig } from "next";

// Report-Only CSP (observation first; nothing is blocked). 'unsafe-inline' remains for the theme bootstrap and Next.js
// inline flight scripts until a nonce/hash strategy is audited. Tighten only after Preview console reports are clean.
const cspReportOnly = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://i.ytimg.com https://raw.githubusercontent.com",
  "font-src 'self' data:",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Baseline security headers (release prerequisite). CSP is intentionally not set here:
  // it needs a separate audit of inline scripts. HSTS omits includeSubDomains until the production domain is confirmed.
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        { key: "Strict-Transport-Security", value: "max-age=31536000" },
        // Preview/Development only: Production headers stay unchanged until the policy is reviewed and approved.
        ...(process.env.VERCEL_ENV === "production" ? [] : [{ key: "Content-Security-Policy-Report-Only", value: cspReportOnly }]),
      ],
    }];
  },
  // Let proxy reject malformed percent encoding before Next normalizes route params.
  // Keep Next's trailing-slash handling unchanged.
  skipProxyUrlNormalize: true,
  outputFileTracingIncludes: {
    "/api/illustration-pilot/*": ["./src/data/illustration-pilot/*.webp"],
  },
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 86400,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "raw.githubusercontent.com",
        pathname: "/palzsoftware/SF6DNA/**",
      },
    ],
  },
};

export default nextConfig;
