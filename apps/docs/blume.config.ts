import { defineConfig } from "blume";
import { openapi } from "blume/reference";

export default defineConfig({
  title: "Webhook SDK",
  description:
    "Send, sign, retry and verify webhooks with Effect on BullMQ, RabbitMQ, Amazon SQS or Upstash QStash.",
  logo: { image: "/logo.svg", text: "Webhook SDK" },
  content: { root: "docs" },
  feedback: false,
  theme: {
    accent: { light: "#7a5c00", dark: "#ffd23f" },
    radius: "md",
    mode: "system",
    fonts: {
      display: {
        name: "Satoshi",
        variants: [{ src: "./fonts/Satoshi-Variable.woff2" }],
      },
      body: {
        name: "Inter Variable",
        variants: [
          {
            src: "./fonts/inter-latin-wght-normal.woff2",
          },
        ],
      },
      mono: {
        name: "Geist Mono Variable",
        variants: [
          {
            src: "./fonts/geist-mono-latin-wght-normal.woff2",
          },
        ],
      },
    },
  },
  github: { owner: "mezotv", repo: "webhook-sdk", dir: "apps/docs" },
  navigation: {
    tabs: [
      { label: "Guide", path: "/" },
      { label: "HTTP API", path: "/api" },
    ],
    actions: [{ label: "Website", href: "https://webhook-sdk.com" }],
  },
  reference: [openapi({ route: "/api", spec: "./openapi.json" })],
  deployment: { site: "https://docs.webhook-sdk.com" },
});
