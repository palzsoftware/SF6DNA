import type { MetadataRoute } from "next";

/**
 * Installable-app manifest only. No service worker is registered: nothing (auth responses, personal data,
 * unpublished strategy, API responses) is cached offline. An offline cache needs its own approved design.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SF6DNA",
    short_name: "SF6DNA",
    description: "Street Fighter 6の診断で課題を見つけ、今日の練習を決める。",
    start_url: "/",
    display: "standalone",
    background_color: "#0d1117",
    theme_color: "#0d1117",
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
