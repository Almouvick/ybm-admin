import os from "os";
import type { NextConfig } from "next";

const localNetworkIps = Object.values(os.networkInterfaces())
  .flat()
  .filter(
    (iface): iface is os.NetworkInterfaceInfo =>
      Boolean(iface && iface.family === "IPv4" && !iface.internal)
  )
  .map((iface) => iface.address);

const nextConfig: NextConfig = {
  /* config options here */
  allowedDevOrigins: Array.from(
    new Set(["127.0.0.1", "192.168.100.5", "10.81.85.230", ...localNetworkIps])
  ),
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'lbyvrxtocoxbkagqdufa.supabase.co',
      },
    ],
  },
  experimental: {
    agentFeedback: true,
    instantInsights: {
      validationLevel: 'manual-warning',
    },
  },
  cacheComponents: true,
  partialPrefetching: true,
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
