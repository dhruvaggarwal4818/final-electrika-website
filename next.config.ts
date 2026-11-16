import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Dev only: lets a phone on the same Wi-Fi open the dev server by LAN IP.
  allowedDevOrigins: ["192.168.1.*"],
};

export default nextConfig;

