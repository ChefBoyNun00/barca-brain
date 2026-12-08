import type { NextConfig } from "next";

/**
 * Safety instructions sent to the browser with every response.
 *
 * The Content-Security-Policy only says who may frame us. It has no script or image rules on
 * purpose: news photos load from many outlets' hosts, and layout.tsx needs its inline scripts.
 */
const SECURITY_HEADERS = [
  // Trust the file type we declare; never guess that a text file is really a script.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Other sites see that a visit came from us, but not which page or what was after the "?".
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The app never uses these, so nothing running on the page may ask for them.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  // No other site may show ours inside a frame. The second line is for older browsers.
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
];

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // The database certificate is read at runtime, so Vercel must be told to ship it.
  outputFileTracingIncludes: { "/*": ["./supabase/certs/**/*"] },
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  // Pages folded into others: old links and shares land on the section that replaced them.
  // Temporary (307), so browsers don't cache them forever in case a page comes back.
  async redirects() {
    return [
      { source: "/stats", destination: "/table#numbers", permanent: false },
      { source: "/history", destination: "/club#nights", permanent: false },
      { source: "/shirt", destination: "/squad", permanent: false },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
