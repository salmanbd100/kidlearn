"use client";

import type { AiUsage, AiUsageQuery } from "@kidlearn/types";
import { AI_USAGE_WINDOWS } from "@kidlearn/types";
import { Button, cn } from "@kidlearn/ui";
import { cva } from "class-variance-authority";
import { TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchAiUsage } from "@/features/admin/api/admin-api";
import { AdminEmptyState } from "@/features/admin/ui/AdminEmptyState";
import { LoadingState } from "@/shared/components/LoadingState";

type Days = AiUsageQuery["days"];

// A cap this full is worth a look before it trips; at 100% the route has already moved on to its fallback.
const NEAR_CAP = 0.8;

const meterFillVariants = cva("h-full rounded-full", {
  variants: {
    level: {
      ok: "bg-primary",
      near: "bg-warning",
      full: "bg-destructive",
    },
  },
});

const PROVIDER_LABELS: Record<string, string> = {
  anthropic: "Anthropic",
  gemini: "Gemini",
  openai: "OpenAI",
  google_tts: "Google Cloud TTS",
};

const BUCKET_LABELS: Record<AiUsage["capsToday"][number]["bucket"], string> = {
  text: "text",
  image: "images",
  audio: "audio",
};

function providerLabel(provider: string): string {
  return PROVIDER_LABELS[provider] ?? provider;
}

const integer = new Intl.NumberFormat("en-GB");
const percent = new Intl.NumberFormat("en-GB", {
  style: "percent",
  maximumFractionDigits: 1,
});

function formatCost(usd: number | null): string {
  if (usd === null) return "—";
  return usd < 0.01 && usd > 0
    ? "< $0.01"
    : new Intl.NumberFormat("en-GB", {
        style: "currency",
        currency: "USD",
      }).format(usd);
}

function formatMs(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`;
}

/** The AI usage card (spec 49, FR-AI-14): calls, tokens, estimated cost and today's caps, from the call ledger. */
export function AiUsageCard() {
  const [days, setDays] = useState<Days>(7);
  const [usage, setUsage] = useState<AiUsage | undefined>();
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );

  const latestRequest = useRef(0);

  const load = useCallback(async (window: Days) => {
    latestRequest.current += 1;
    const request = latestRequest.current;
    setStatus("loading");
    const result = await fetchAiUsage(window);
    // Switching windows can leave the slower answer arriving last, under the wrong button.
    if (request !== latestRequest.current) return;
    if (result.ok) {
      setUsage(result.data);
      setStatus("ready");
      return;
    }
    setStatus("error");
  }, []);

  useEffect(() => {
    void load(days);
  }, [load, days]);

  const caps = usage === undefined ? [] : capMeters(usage);

  return (
    <section
      aria-labelledby="ai-usage-heading"
      className="flex flex-col gap-4 rounded-(--radius) border border-border bg-card p-5 shadow-xs"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2
            id="ai-usage-heading"
            className="font-semibold text-foreground text-sm"
          >
            AI usage
          </h2>
          <p className="text-muted-foreground text-xs">
            Estimated at list price — not a bill. Free-tier calls cost nothing.
          </p>
        </div>
        {/* biome-ignore lint/a11y/useSemanticElements: a fieldset would add a border and legend the toggle does not need. */}
        <div role="group" aria-label="Window" className="flex gap-1">
          {AI_USAGE_WINDOWS.map((window) => (
            <Button
              key={window}
              type="button"
              size="sm"
              variant={window === days ? "default" : "outline"}
              aria-pressed={window === days}
              onClick={() => setDays(window)}
            >
              {window} days
            </Button>
          ))}
        </div>
      </header>

      {status === "error" ? (
        <AdminEmptyState
          tone="error"
          icon={TriangleAlert}
          title="Could not load AI usage."
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void load(days)}
            >
              Try again
            </Button>
          }
        />
      ) : null}

      {status === "loading" && usage === undefined ? (
        <LoadingState label="Loading AI usage…" isLabelVisible />
      ) : null}

      {usage === undefined || status === "error" ? null : (
        <>
          {usage.byProvider.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No AI calls in the last {usage.window.days} days.
            </p>
          ) : (
            <>
              <UsageTable
                caption={`By provider, last ${usage.window.days} days`}
                headers={[
                  "Provider",
                  "Calls",
                  "Input",
                  "Output",
                  "Est. cost",
                  "Failed",
                  "Fallback",
                ]}
                rows={usage.byProvider.map((row) => ({
                  key: row.provider,
                  label: providerLabel(row.provider),
                  cells: [
                    integer.format(row.calls),
                    integer.format(row.inputTokens),
                    integer.format(row.outputTokens),
                    formatCost(row.estimatedCostUsd),
                    percent.format(row.failureRate),
                    percent.format(row.fallbackRate),
                  ],
                }))}
              />
              <UsageTable
                caption={`By task, last ${usage.window.days} days`}
                numericFrom={2}
                headers={[
                  "Task",
                  "Provider",
                  "Calls",
                  "Est. cost",
                  "p50",
                  "p95",
                ]}
                rows={usage.byTask.map((row) => ({
                  key: `${row.task}:${row.provider}`,
                  label: row.task,
                  cells: [
                    providerLabel(row.provider),
                    integer.format(row.calls),
                    formatCost(row.estimatedCostUsd),
                    formatMs(row.p50LatencyMs),
                    formatMs(row.p95LatencyMs),
                  ],
                }))}
              />
            </>
          )}

          {usage.unpricedModels.length === 0 ? null : (
            <p className="text-muted-foreground text-xs">
              No list price for {usage.unpricedModels.join(", ")} — their calls
              are left out of the cost, not counted as $0.
            </p>
          )}

          <div className="flex flex-col gap-3">
            <h3 className="font-medium text-foreground text-sm">
              Today's caps
            </h3>
            <ul className="grid gap-3 sm:grid-cols-2">
              {caps.map((cap) => (
                <CapMeter
                  key={cap.id}
                  label={cap.label}
                  used={cap.used}
                  cap={cap.cap}
                />
              ))}
            </ul>
          </div>
        </>
      )}
    </section>
  );
}

interface CapMeterData {
  id: string;
  label: string;
  used: number;
  cap: number;
}

function capMeters(usage: AiUsage): CapMeterData[] {
  return [
    ...usage.capsToday.map((row) => ({
      id: `${row.provider}:${row.bucket}`,
      label: `${providerLabel(row.provider)} · ${BUCKET_LABELS[row.bucket]}`,
      used: row.used,
      cap: row.cap,
    })),
    {
      id: "parentNote",
      label: "Weekly parent notes · all providers",
      used: usage.parentNotesToday.used,
      cap: usage.parentNotesToday.cap,
    },
  ];
}

function CapMeter({ label, used, cap }: Omit<CapMeterData, "id">) {
  const share = cap === 0 ? (used > 0 ? 1 : 0) : Math.min(used / cap, 1);
  const level = share >= 1 ? "full" : share >= NEAR_CAP ? "near" : "ok";
  // State in words beside the bar, so it never rests on colour alone.
  const note =
    cap === 0
      ? "off"
      : level === "full"
        ? "cap reached"
        : level === "near"
          ? "nearly full"
          : undefined;

  return (
    <li className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="text-foreground">{label}</span>
        <span className="text-muted-foreground tabular-nums">
          {integer.format(used)} / {integer.format(cap)}
          {note === undefined ? null : ` · ${note}`}
        </span>
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: a native <meter> cannot be filled with the theme's tokens in every browser. */}
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={cap}
        aria-valuenow={Math.min(used, cap)}
        aria-valuetext={`${used} of ${cap}${note === undefined ? "" : `, ${note}`}`}
        className="h-1.5 overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn(meterFillVariants({ level }))}
          style={{ width: `${share * 100}%` }}
        />
      </div>
    </li>
  );
}

function UsageTable({
  caption,
  headers,
  rows,
  numericFrom = 1,
}: {
  caption: string;
  headers: readonly string[];
  /** The first column, counting the row header as 0, that holds figures and aligns right. */
  numericFrom?: number;
  rows: readonly { key: string; label: string; cells: readonly string[] }[];
}) {
  return (
    <div className="overflow-x-auto rounded-(--radius) border border-border">
      <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
        <caption className="px-3 py-2 text-left font-medium text-foreground text-xs">
          {caption}
        </caption>
        <thead className="bg-muted">
          <tr>
            {headers.map((header, index) => (
              <th
                key={header}
                scope="col"
                className={cn(
                  "px-3 py-2 font-medium text-foreground",
                  index >= numericFrom && "text-right",
                )}
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="border-border border-t">
              <th scope="row" className="px-3 py-2 font-medium text-foreground">
                {row.label}
              </th>
              {row.cells.map((cell, index) => (
                <td
                  // biome-ignore lint/suspicious/noArrayIndexKey: a table's columns are fixed, so the index is the column.
                  key={index}
                  className={cn(
                    "px-3 py-2 text-muted-foreground",
                    index + 1 >= numericFrom && "text-right tabular-nums",
                  )}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
