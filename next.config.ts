import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async headers() {
    const privateTokenHeaders = [
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
      { key: "Cache-Control", value: "no-store" },
      { key: "Referrer-Policy", value: "no-referrer" },
    ];
    return [
      { source: "/invite/:path*", headers: privateTokenHeaders },
      { source: "/g/:path*", headers: privateTokenHeaders },
      { source: "/accept-invite", headers: privateTokenHeaders },
      { source: "/reset-password", headers: privateTokenHeaders },
    ];
  },
};

export default nextConfig;
