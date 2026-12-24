import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertCircle, Loader2, BarChart3, Table2 } from "lucide-react";
import { cn } from "../../lib/utils";
import {
  RAMP,
  RAMP_INK,
  RAMP_STEPS,
  SOLID,
  useWidth,
  type SalesSlice,
} from "../../lib/salesViz";

interface TooltipPayload {
  payload?: SalesSlice;
}

/**
 * One mark's readout. The value leads and the name follows: the reader has
 * already picked the bar, so what they came for is the number.
 */
export const SalesTooltip: React.FC<{
  active?: boolean;
  payload?: TooltipPayload[];
  format: (v: number) => string;
  countLabel: string;
  /** True when the bar's length already IS the count, so it is not repeated. */
  valueIsCount?: boolean;
}> = ({ active, payload, format, countLabel, valueIsCount }) => {
  const slice = payload?.[0]?.payload;
  if (!active || !slice) return null;
  return (
    <div className="rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--card))] px-3 py-2 shadow-lg">
      <p className="text-sm font-semibold text-[hsl(var(--foreground))]">
        {format(slice.value)}
      </p>
      <p className="text-xs text-[hsl(var(--muted-foreground))]">
        {slice.label}
      </p>
      {!valueIsCount && (
        <p className="text-xs text-[hsl(var(--muted-foreground))]">
          {countLabel}: {slice.count}
        </p>
      )}
    </div>
  );
};

/**
 * The shell every panel sits in: its heading, the chart or the same numbers
 * as a table, and the states where there is no chart to draw.
 *
 * THE TABLE IS NOT A FALLBACK. A chart encodes with position and colour, and
 * neither is available to a screen reader or to a reader who needs the exact
 * figure. Every panel carries the table so no value on this page is reachable
 * only by looking at it.
 */
export const ChartCard: React.FC<{
  title: string;
  subtitle?: string;
  /** Said under the chart — e.g. how many records carry no value here. */
  note?: string;
  slices: SalesSlice[];
  /** Column heading for the metric in the table view. */
  valueHeading: string;
  format: (v: number) => string;
  isLoading: boolean;
  isFetching?: boolean;
  isError: boolean;
  emptyText: string;
  className?: string;
  children: React.ReactNode;
}> = ({
  title,
  subtitle,
  note,
  slices,
  valueHeading,
  format,
  isLoading,
  isFetching,
  isError,
  emptyText,
  className,
  children,
}) => {
  const { t } = useTranslation();
  const [asTable, setAsTable] = useState(false);

  return (
    <section
      className={cn(
        "sales-viz flex flex-col rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-4",
        className,
      )}
    >
      <header className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold text-[hsl(var(--foreground))]">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-xs text-[hsl(var(--muted-foreground))]">
              {subtitle}
            </p>
          )}
        </div>
        {slices.length > 0 && (
          <button
            type="button"
            onClick={() => setAsTable((v) => !v)}
            aria-pressed={asTable}
            className="shrink-0 rounded-lg border border-[hsl(var(--border))] p-1.5 text-[hsl(var(--muted-foreground))] transition-colors hover:text-[hsl(var(--foreground))]"
            title={
              asTable
                ? t("crm.salesDashboard.showChart", {
                    defaultValue: "Show the chart",
                  })
                : t("crm.salesDashboard.showTable", {
                    defaultValue: "Show the figures",
                  })
            }
          >
            {asTable ? (
              <BarChart3 className="h-4 w-4" />
            ) : (
              <Table2 className="h-4 w-4" />
            )}
          </button>
        )}
      </header>

      {isLoading ? (
        <div className="flex flex-1 items-center justify-center py-10">
          <Loader2 className="h-5 w-5 animate-spin text-[hsl(var(--muted-foreground))]" />
        </div>
      ) : isError ? (
        <div className="flex flex-1 items-center gap-2 py-6 text-sm text-[hsl(var(--muted-foreground))]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {t("crm.salesDashboard.panelFailed", {
            defaultValue: "These figures could not be read.",
          })}
        </div>
      ) : slices.length === 0 ? (
        <p className="flex-1 py-6 text-sm text-[hsl(var(--muted-foreground))]">
          {emptyText}
        </p>
      ) : (
        <div
          className={cn(
            "flex-1 transition-opacity",
            // Hold the previous render while the next one is on the wire:
            // a skeleton here would throw the card's height away and move
            // every panel under it.
            isFetching && "opacity-60",
          )}
        >
          {asTable ? (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[hsl(var(--border))] text-xs text-[hsl(var(--muted-foreground))]">
                  <th className="py-1.5 text-start font-medium">
                    {t("crm.salesDashboard.group", { defaultValue: "Group" })}
                  </th>
                  <th className="py-1.5 text-end font-medium">
                    {valueHeading}
                  </th>
                </tr>
              </thead>
              <tbody>
                {slices.map((slice) => (
                  <tr
                    key={slice.key}
                    className="border-b border-[hsl(var(--border))] last:border-0"
                  >
                    <td className="py-1.5 text-[hsl(var(--foreground))]">
                      {slice.label}
                    </td>
                    <td className="py-1.5 text-end font-medium tabular-nums text-[hsl(var(--foreground))]">
                      {format(slice.value)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            children
          )}
        </div>
      )}

      {note && (
        <p className="mt-3 text-xs text-[hsl(var(--muted-foreground))]">
          {note}
        </p>
      )}
    </section>
  );
};

/**
 * Ranked horizontal bars, in ONE colour, drawn in plain CSS.
 *
 * NOT a chart library, deliberately. These bars need no axis and no scale
 * component — a width per row and a label at the end is the whole figure —
 * and a library that lays out in pixels has to be told, twice, which way
 * Arabic runs. Recharts put the value labels on the wrong end of the bar
 * under `reversed`, over the bar rather than past it. CSS logical properties
 * get it right with no flag at all: the bar grows from the inline start and
 * `rounded-e` rounds the data end, whichever side that is today.
 *
 * The categories here — people, territories, reasons — have no order of their
 * own, so colour has nothing to say about them. One hue for every bar: a ramp
 * would spend the only free channel restating the length.
 */
export const RankedBars: React.FC<{
  slices: SalesSlice[];
  format: (v: number) => string;
  countLabel: string;
  /** True when the bar's length already IS the count. */
  valueIsCount?: boolean;
  fill?: string;
}> = ({ slices, format, countLabel, valueIsCount, fill = SOLID }) => {
  const max = useMemo(
    () => Math.max(...slices.map((s) => s.value), 0),
    [slices],
  );
  return (
    <ul className="space-y-1.5">
      {slices.map((slice, i) => (
        <li
          key={slice.key}
          // The whole ROW is the hit target, not the painted bar: a 20px
          // mark is a pinpoint, and a bar near zero would have none at all.
          tabIndex={0}
          className="group relative flex items-center gap-3 rounded-md py-1 outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--primary)/0.5)]"
        >
          <span className="w-28 shrink-0 truncate text-end text-xs text-[hsl(var(--muted-foreground))]">
            {slice.label}
          </span>
          <span className="h-5 flex-1">
            <span
              className="block h-full rounded-e-[4px]"
              style={{
                width: `${max > 0 ? Math.max((slice.value / max) * 100, 1.5) : 0}%`,
                backgroundColor: fill,
              }}
            />
          </span>
          <span className="w-16 shrink-0 text-xs font-medium tabular-nums text-[hsl(var(--foreground))]">
            {format(slice.value)}
          </span>
          {/* Hover and keyboard focus say the same thing — and neither is
              the only way to read it: the value is on the row already, and
              the table view carries both without pointing at anything.
              The readout sits above its row, except on the top row, where
              above is the card's own title. */}
          <span
            className={`pointer-events-none absolute z-20 hidden rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--card))] px-3 py-2 shadow-lg group-hover:block group-focus-within:block ltr:left-28 rtl:right-28 ${
              i === 0 ? "top-full mt-1" : "bottom-full mb-1"
            }`}
          >
            <span className="block text-sm font-semibold text-[hsl(var(--foreground))]">
              {format(slice.value)}
            </span>
            <span className="block whitespace-nowrap text-xs text-[hsl(var(--muted-foreground))]">
              {slice.label}
              {!valueIsCount && ` · ${countLabel}: ${slice.count}`}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
};

/** Roughly how wide a label renders at 11px, for the fits-or-not decision. */
const CHAR_PX = 6.2;
const LABEL_PADDING_PX = 16;
const SEGMENT_GAP_PX = 2;

/**
 * One whole, split into its parts: a 28px bar of blocks in rank order, each
 * its own step of the ramp, with a 2px gap of the card's own colour between
 * them rather than a stroke around each.
 *
 * A block prints its share only when the text FITS: the width is measured,
 * not guessed, because a clipped "4" that was meant to be "43%" is worse than
 * no label at all. Whatever a block cannot print, the legend under it and the
 * table view still carry.
 */
export const SegmentedBar: React.FC<{
  slices: SalesSlice[];
  format: (v: number) => string;
}> = ({ slices, format }) => {
  const [ref, width] = useWidth<HTMLDivElement>();
  const total = useMemo(
    () => slices.reduce((sum, s) => sum + s.value, 0),
    [slices],
  );
  if (total <= 0) return null;

  const plotted = width - SEGMENT_GAP_PX * Math.max(slices.length - 1, 0);

  return (
    <div>
      <div ref={ref} className="flex h-7 w-full" role="img">
        {slices.map((slice, i) => {
          const share = slice.value / total;
          const px = plotted * share;
          const text = `${Math.round(share * 100)}%`;
          const fits = px >= text.length * CHAR_PX + LABEL_PADDING_PX;
          return (
            <div
              key={slice.key}
              className="flex h-full items-center overflow-hidden rounded-[4px]"
              style={{
                flex: `0 0 ${share * 100}%`,
                backgroundColor: RAMP[Math.min(i, RAMP_STEPS - 1)],
                marginInlineEnd: i < slices.length - 1 ? SEGMENT_GAP_PX : 0,
              }}
            >
              {fits && (
                <span
                  className="ps-2 text-[11px] font-medium"
                  style={{ color: RAMP_INK[Math.min(i, RAMP_STEPS - 1)] }}
                >
                  {text}
                </span>
              )}
            </div>
          );
        })}
      </div>
      <ul className="mt-3 space-y-1.5">
        {slices.map((slice, i) => (
          <li
            key={slice.key}
            className="flex items-center gap-2 text-xs text-[hsl(var(--muted-foreground))]"
          >
            <span
              aria-hidden
              className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
              style={{ backgroundColor: RAMP[Math.min(i, RAMP_STEPS - 1)] }}
            />
            <span className="min-w-0 flex-1 truncate text-[hsl(var(--foreground))]">
              {slice.label}
            </span>
            <span className="shrink-0 tabular-nums">{format(slice.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
