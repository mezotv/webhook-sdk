import "./globals.css";

import { buttonVariants } from "@/components/button/components/button";
import { CodeBlock } from "@/components/code-block/components/code-block";
import { Dither } from "@/components/landing/dither";
import { Logo } from "@/components/landing/logo";
import { QueuePicker } from "@/components/landing/queue-picker";
import { RetryTimeline } from "@/components/landing/retry-timeline";
import { PackageCommand } from "@/components/package-command/components/package-command";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/table/components/table";
import { Heading, Text } from "@/components/typography/components/typography";
import { RECEIVE_SAMPLE, SERVER_SAMPLE } from "@/constants/code-samples";
import { FAILURES } from "@/constants/failures";
import { INTEGRATIONS } from "@/constants/integrations";
import {
  DOCS_URL,
  GITHUB_URL,
  INSTALL_COMMAND,
  NAV_LINKS,
  SITE_DESCRIPTION,
  SITE_TITLE,
  SITE_URL,
} from "@/constants/site";

export default function Page() {
  return (
    <>
      <title>{SITE_TITLE}</title>
      <meta content={SITE_DESCRIPTION} name="description" />
      <link href={`${SITE_URL}/`} rel="canonical" />
      <link href="/favicon.svg" rel="icon" type="image/svg+xml" />
      <link
        as="font"
        crossOrigin=""
        href="/fonts/Satoshi-Variable.woff2"
        rel="preload"
        type="font/woff2"
      />
      <meta content={SITE_TITLE} property="og:title" />
      <meta content={SITE_DESCRIPTION} property="og:description" />
      <meta content={`${SITE_URL}/`} property="og:url" />
      <meta content="website" property="og:type" />
      <meta content={`${SITE_URL}/og.png`} property="og:image" />
      <meta content="summary_large_image" name="twitter:card" />

      <header className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 lg:px-8">
        <a className="flex items-center gap-2.5" href="/">
          <Logo className="size-7" />
          <span className="font-display text-lg font-medium tracking-tight">
            Webhook SDK
          </span>
        </a>
        <nav
          aria-label="Main"
          className="flex items-center gap-6 text-sm max-md:hidden"
        >
          {NAV_LINKS.map((link) => (
            <a
              className="text-muted-foreground hover:text-foreground transition-colors"
              href={link.href}
              key={link.href}
            >
              {link.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <a
            className={buttonVariants({ size: "lg", variant: "ghost" })}
            href={GITHUB_URL}
          >
            GitHub
          </a>
          <a
            className={buttonVariants({ size: "lg", variant: "outline" })}
            href={DOCS_URL}
          >
            Docs
          </a>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-7xl items-center gap-x-16 gap-y-12 px-5 pt-10 md:pt-16 lg:grid-cols-2 lg:px-8">
          <div className="flex min-w-0 flex-col items-start gap-7">
            <Heading className="max-w-xl" render={<h1 />} size="hero">
              Send webhooks through the queue you already run
            </Heading>
            <Text className="max-w-lg" size="lg" tone="muted">
              A TypeScript SDK built on Effect. It signs, retries and logs every
              delivery, and your code stays the same on BullMQ, RabbitMQ, SQS
              and QStash.
            </Text>
            <div className="w-full max-w-md">
              <PackageCommand command={INSTALL_COMMAND} />
            </div>
            <a
              className={buttonVariants({
                className: "h-10 px-4",
                size: "lg",
                variant: "secondary",
              })}
              href={`${DOCS_URL}/quickstart`}
            >
              Read the quickstart
            </a>
          </div>
          <RetryTimeline />
        </section>

        <section
          className="mx-auto flex max-w-7xl scroll-mt-8 flex-col gap-10 px-5 pt-28 lg:px-8"
          id="queues"
        >
          <div className="flex max-w-xl flex-col gap-4">
            <Heading>Change queues in one file</Heading>
            <Text tone="muted">
              Every queue implements the same two functions, send and run. Pick
              one and only queue.ts changes. To add your own, implement those
              two.
            </Text>
          </div>
          <QueuePicker />
        </section>

        <section
          className="mx-auto grid max-w-7xl scroll-mt-8 items-start gap-8 px-5 pt-28 lg:grid-cols-2 lg:gap-16 lg:px-8"
          id="receiving"
        >
          <div className="flex max-w-md flex-col gap-4">
            <Heading>Checked signatures and no repeats by default</Heading>
            <Text tone="muted">
              handleWebhook refuses unsigned requests and runs each event ID
              once, even when retries arrive at the same time. It works with any
              sender that follows the Standard Webhooks spec.
            </Text>
          </div>
          <CodeBlock
            code={RECEIVE_SAMPLE}
            filename="route.ts"
            label="route.ts"
          />
        </section>

        <section
          className="mx-auto flex max-w-7xl scroll-mt-8 flex-col gap-10 px-5 pt-28 lg:px-8"
          id="integrations"
        >
          <div className="flex max-w-xl flex-col gap-4">
            <Heading>Use it with hosted delivery and MCP</Heading>
            <Text tone="muted">
              Swap one layer to hand delivery to a provider. Your events and the
              code that sends them stay as they are.
            </Text>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-2/5">With</TableHead>
                <TableHead>What it does</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {INTEGRATIONS.map(({ name, use, href }) => (
                <TableRow key={name}>
                  <TableCell className="min-w-36 py-3.5 font-medium text-pretty whitespace-normal">
                    <a
                      className="decoration-muted-foreground/50 hover:decoration-foreground underline underline-offset-4 transition-colors"
                      href={href}
                    >
                      {name}
                    </a>
                  </TableCell>
                  <TableCell className="text-muted-foreground py-3.5 text-pretty whitespace-normal">
                    {use}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>

        <section
          className="mx-auto flex max-w-7xl scroll-mt-8 flex-col gap-10 px-5 pt-28 lg:px-8"
          id="failures"
        >
          <div className="flex max-w-xl flex-col gap-4">
            <Heading>What happens when something breaks</Heading>
            <Text tone="muted">
              A delivery can arrive more than once or out of order. Each one
              carries a webhook-id that receivers can use to skip repeats.
            </Text>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-2/5">When</TableHead>
                <TableHead>Then</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {FAILURES.map(({ when, result }) => (
                <TableRow key={when}>
                  <TableCell className="min-w-36 py-3.5 font-medium text-pretty whitespace-normal">
                    {when}
                  </TableCell>
                  <TableCell className="text-muted-foreground py-3.5 text-pretty whitespace-normal">
                    {result}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>

        <section
          className="mx-auto grid max-w-7xl scroll-mt-8 items-start gap-8 px-5 py-28 lg:grid-cols-2 lg:gap-16 lg:px-8"
          id="server"
        >
          <div className="flex max-w-md flex-col items-start gap-4">
            <Heading>Run it as its own server</Heading>
            <Text tone="muted">
              The repo includes an HTTP backend for teams that don't want the
              SDK inside their app. Run the API and the workers together or
              scale them apart.
            </Text>
            <a
              className={buttonVariants({
                className: "mt-2 h-10 px-4",
                size: "lg",
                variant: "outline",
              })}
              href={`${DOCS_URL}/server`}
            >
              Set up the server
            </a>
          </div>
          <CodeBlock code={SERVER_SAMPLE} filename="Terminal" label="request" />
        </section>
      </main>

      <footer className="border-border border-t">
        <div className="text-muted-foreground mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm lg:px-8">
          <span>Made by Dominik. MIT licensed.</span>
          <div className="flex gap-6">
            <a
              className="hover:text-foreground transition-colors"
              href={DOCS_URL}
            >
              Docs
            </a>
            <a
              className="hover:text-foreground transition-colors"
              href={GITHUB_URL}
            >
              GitHub
            </a>
          </div>
        </div>
        <Dither
          back="--background"
          className="h-0 w-full has-[canvas]:h-48 md:has-[canvas]:h-80"
          front="--parcel-bright"
          shape="wave"
        />
      </footer>
    </>
  );
}
