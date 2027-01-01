import { DOCS_URL } from "@/constants/site";
import type { Integration } from "@/types/integrations";

export const INTEGRATIONS: readonly Integration[] = [
  {
    name: "Svix",
    use: "Svix delivers your webhooks, so you don't need a queue or a database.",
    href: `${DOCS_URL}/hosted/svix`,
  },
  {
    name: "Hookdeck Outpost",
    use: "The same with Outpost, on Hookdeck's servers or your own.",
    href: `${DOCS_URL}/hosted/outpost`,
  },
  {
    name: "mcp-use",
    use: "Agents subscribe to your events over MCP, and Postgres keeps their subscriptions.",
    href: `${DOCS_URL}/integrations/mcp`,
  },
  {
    name: "Farm.js",
    use: "Signatures work in both directions with Farm's own webhooks package.",
    href: `${DOCS_URL}/integrations/farm`,
  },
];
