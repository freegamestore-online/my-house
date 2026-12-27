/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

const fonts = (urlPattern: RegExp, cacheName: string, maxEntries: number) => ({
  urlPattern,
  handler: "CacheFirst" as const,
  options: {
    cacheName,
    expiration: { maxEntries, maxAgeSeconds: 60 * 60 * 24 * 365 },
    cacheableResponse: { statuses: [0, 200] },
  },
});

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,svg,ico,woff2,json}"],
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
        runtimeCaching: [
          fonts(/^https:\/\/fonts\.googleapis\.com\/.*/i, "google-fonts-stylesheets", 10),
          fonts(/^https:\/\/fonts\.gstatic\.com\/.*/i, "google-fonts-webfonts", 30),
        ],
      },
      // min_viewport_width is read by the store's own checks and isn't in the plugin's type.
      manifest: {
        name: "My House",
        short_name: "My House",
        description: "Look after your own house: fix what breaks, pay the bills, decorate and renovate.",
        start_url: "/",
        display: "standalone",
        background_color: "#121b1e",
        theme_color: "#17687a",
        orientation: "any",
        min_viewport_width: 320,
        icons: [
          { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
          { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any maskable" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
        ],
      } as Record<string, unknown>,
    }),
  ],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: "./src/test/setup.ts",
  },
});
