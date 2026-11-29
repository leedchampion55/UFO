import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "What the UFO?!",
    short_name: "What the UFO?!",
    description: "Strange Encounters of the Cornish Kind",
    start_url: "/",
    display: "standalone",
    background_color: "#071821",
    theme_color: "#091620",
    icons: [
      { src: "/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
