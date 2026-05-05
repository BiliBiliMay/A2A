import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AgentMeet",
    short_name: "AgentMeet",
    description: "Personal agents that schedule meetings with each other.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#f7f8f5",
    theme_color: "#1c1917",
    icons: [
      {
        src: "/agentmeet-icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
