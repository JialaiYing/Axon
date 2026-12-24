// Supabase is opt-in and self-hosted per project, so allow any *.supabase.co
// origin rather than hardcoding one project ref. Next's dev server (Fast
// Refresh/webpack HMR) evaluates code via `eval`, so `unsafe-eval` is only
// added outside production — the deployed build never needs it.
//
// `upgrade-insecure-requests` (and HSTS) are production-only: browsers treat
// localhost as trustworthy and skip the upgrade, but private LAN IPs
// (192.168.x / 10.x / 172.16-31.x) get rewritten to https:// and fail on the
// plain HTTP dev server — so Network host looks broken while Local works.
const isDev = process.env.NODE_ENV !== "production";
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.supabase.co",
  "font-src 'self' data:",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ...(isDev
    ? []
    : [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
      ]),
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Default bottom-left dev indicator sits directly on top of the sidebar's
  // collapse button — move it out of the way.
  devIndicators: {
    position: "bottom-right",
  },
  // Pages that were merged or removed. Temporary, so browsers don't remember them for good.
  async redirects() {
    return [
      { source: "/goals", destination: "/dashboard", permanent: false },
      { source: "/rank", destination: "/analytics", permanent: false },
      { source: "/flashcards", destination: "/dashboard", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: SECURITY_HEADERS,
      },
    ];
  },
};

export default nextConfig;
