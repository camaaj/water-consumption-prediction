import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static export: the public prediction form runs the model in the browser, so
  // the site needs no Node server and deploys as plain files. The dashboard
  // pages still build — they are client components that talk to the backend
  // when one is running locally.
  output: "export",

  // next/image's optimizer needs a server; the app uses plain <img> tags, but
  // this keeps the export from failing if an <Image> is ever added.
  images: { unoptimized: true },

  // Emit directory-style URLs (/login/index.html) so static hosts resolve
  // routes without custom rewrite rules.
  trailingSlash: true,

  // Disable floating development indicator badge
  devIndicators: false,

  // Faster cold compiles + smaller client bundles for icon/chart libs
  experimental: {
    optimizePackageImports: ["lucide-react", "recharts", "framer-motion"],
  },

  // Production response compression
  compress: true,

  // Avoid shipping browser source maps in production
  productionBrowserSourceMaps: false,

  // Keep powered-by header off (tiny security/perf win)
  poweredByHeader: false,

  // Turbopack is default in Next.js 16; keep config explicit for clarity
  turbopack: {},
};

export default nextConfig;
