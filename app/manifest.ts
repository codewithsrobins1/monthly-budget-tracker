import type { MetadataRoute } from "next";
import { appearanceFallbackColor } from "../lib/finance-appearance";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Budget Tracker",
    short_name: "Budget",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: appearanceFallbackColor,
    theme_color: appearanceFallbackColor,
    icons: [
      { src: "/icon.png", sizes: "192x192", type: "image/png" },
      { src: "/app-icon.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
