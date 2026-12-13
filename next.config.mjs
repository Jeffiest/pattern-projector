import withSerwistInit from "@serwist/next";
import createNextIntlPlugin from "next-intl/plugin";

// GitHub Pages serves this site from https://<user>.github.io/<repo>/, so every
// URL needs the repo name in front. Set BASE_PATH="" to host at a domain root.
const basePath = process.env.BASE_PATH ?? "/pattern-projector";

const withSerwist = withSerwistInit({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  cacheOnFrontEndNav: true,
  reloadOnOnline: true,
  disable: process.env.NODE_ENV === "development",
});

const withNextIntl = createNextIntlPlugin();

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Build plain HTML/JS/CSS files into ./out for static hosting (GitHub Pages).
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  webpack: (config) => {
    config.resolve.alias.canvas = false;
    config.resolve.fallback = { fs: false };
    return config;
  },
};

export default withNextIntl(withSerwist(nextConfig));
