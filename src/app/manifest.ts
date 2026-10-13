import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ESN Task Scheduler",
    short_name: "ESN Tasks",
    description: "Assign and view volunteer tasks for ESN events",
    start_url: "/events",
    display: "standalone",
    background_color: "#ec008c",
    theme_color: "#ec008c",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
