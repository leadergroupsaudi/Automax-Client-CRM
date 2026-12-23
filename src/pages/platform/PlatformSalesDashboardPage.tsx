import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertCircle,
  KanbanSquare,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { reportApi } from "../../api/admin";
import {
  useEoRecordTypes,
  useEoWorkflowStates,
} from "../../hooks/useEoRecords";
import { useEoEffectiveFields } from "../../hooks/useEoRecords";
import { useResolvedOptions } from "../../hooks/useLookupValues";
import { usePermissions } from "../../hooks/usePermissions";
import type { PlatformFieldDefinition } from "../../types/platformRecord";
import type { ReportAggregateRow } from "../../types";
import {
  ChartCard,
  RankedBars,
  SalesTooltip,
  SegmentedBar,
} from "../../components/platform/SalesChartKit";
import {
  RAMP,
  RAMP_STEPS,
  SALES_VIZ_STYLE,
  useCompact,
  useExact,
  type SalesSlice,
} from "../../lib/salesViz";

/**
 * The sales dashboard: what the pipeline is worth, who is carrying it, where
 * it came from, and why deals close the way they do.
 *
 * EVERY FIGURE IS AGGREGATED IN THE DATABASE, never added up in the browser.
 * A page of records adds up to the wrong number — quietly, and more wrongly
 * the more records there are — so each panel asks
 * POST /admin/reports/aggregate for its own grouped answer. That endpoint
 * applies the caller's row-level visibility, so two people with different
 * reach see two honest dashboards rather than one and a leak.
 *
 * The record type is named here rather than taken from the URL. The panels
 * read opportunity fields by key — source, territory, forecast_category, the
 * win and loss reasons — so a board pointed at another type would draw six
 * empty cards and call it a dashboard.
 */
const TYPE_KEY = "crm_opportunity";

/** Probability-adjusted money: the one figure a forecast is built on. */
const WEIGHTED_FIELD = "weighted_value";
/** The same deals at face value, in the base currency. */
const GROSS_FIELD = "expected_value_base";

/**
 * The two terminal stages, by the code the CRM workflow seeds. Terminal-ness
 * itself comes from the workflow (state_type), so a renamed stage still
 * counts as closed; only telling WON from LOST needs these.
 */
const WON_CODE = "won";
const LOST_CODE = "lost";

/** How many groups a ranked panel draws before the tail becomes "Other". */
const RANKED_LIMIT = 8;

interface AggregateArgs {
  groupBy: string;
  metric?: "sum" | "count";
  metricField?: string;
}

/** One grouped question, asked of the opportunity register. */
function useAggregate({
  groupBy,
  metric = "count",
  metricField,
}: AggregateArgs) {
  return useQuery({
    queryKey: [
      "reports",
      "aggregate",
      TYPE_KEY,
      groupBy,
      metric,
      metricField ?? "",
    ],
    queryFn: () =>
      reportApi.aggregate({
        data_source: TYPE_KEY,
        group_by: groupBy,
        metric,
        metric_field: metricField,
      }),
  });
}

/**
 * The rows of an aggregate as slices, with the groups that carry no value
 * dropped and counted instead.
 *
 * A record whose source was never filled in is not a source called "". It is
 * a gap in the data, and a chart that drew it as a category would invent one;
 * the count of them is said under the chart instead.
 */
function toSlices(
  rows: ReportAggregateRow[] | undefined,
  label: (row: ReportAggregateRow) => string,
  metricIsCount: boolean,
): { slices: SalesSlice[]; unset: number } {
  let unset = 0;
  const slices: SalesSlice[] = [];
  for (const row of rows ?? []) {
    const key = row.group_id || row.group;
    if (!key || !key.trim()) {
      unset += row.count;
      continue;
    }
    const value = metricIsCount ? row.count : (row.value ?? 0);
    if (value <= 0) continue;
    slices.push({ key, label: label(row), value, count: row.count });
  }
  return { slices, unset };
}

/** Largest first, with everything past the cap folded into one "Other". */
function ranked(slices: SalesSlice[], limit: number, otherLabel: string) {
  const sorted = [...slices].sort((a, b) => b.value - a.value);
  if (sorted.length <= limit) return sorted;
  const head = sorted.slice(0, limit - 1);
  const tail = sorted.slice(limit - 1);
  return [
    ...head,
    {
      key: "__other",
      label: otherLabel,
      value: tail.reduce((sum, s) => sum + s.value, 0),
      count: tail.reduce((sum, s) => sum + s.count, 0),
    },
  ];
}

/**
 * A dropdown's codes read back as the labels the field defines. The aggregate
 * groups by the stored code, and the stored code is not a word anyone chose
 * to read: "closed_won" is configuration, "Closed Won" is the label.
 */
function useOptionLabels(fields: PlatformFieldDefinition[], key: string) {
  const field = useMemo(
    () =>
      fields.find((f) => f.key === key) ??
      ({ key, config: {} } as unknown as PlatformFieldDefinition),
    [fields, key],
  );
  const { options } = useResolvedOptions(field);
  return useMemo(() => {
    const byCode = new Map(options.map((o) => [o.value, o.label]));
    return (code: string) => byCode.get(code) ?? code;
  }, [options]);
}

/** The order a dropdown declares, so an ordered scale is not sorted by size. */
function useOptionOrder(fields: PlatformFieldDefinition[], key: string) {
  const field = useMemo(
    () =>
      fields.find((f) => f.key === key) ??
      ({ key, config: {} } as unknown as PlatformFieldDefinition),
    [fields, key],
  );
  const { options } = useResolvedOptions(field);
  return useMemo(() => new Map(options.map((o, i) => [o.value, i])), [options]);
}

/** A headline number and its name. No sparkline: there is no history to draw. */
const StatTile: React.FC<{ label: string; value: string; hint?: string }> = ({
  label,
  value,
  hint,
}) => (
  <div className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-4">
    <p className="text-xs font-medium text-[hsl(var(--muted-foreground))]">
      {label}
    </p>
    <p className="mt-1 text-2xl font-semibold text-[hsl(var(--foreground))]">
      {value}
    </p>
    {hint && (
      <p className="mt-0.5 text-xs text-[hsl(var(--muted-foreground))]">
        {hint}
      </p>
    )}
  </div>
);

/**
 * Columns in the ramp, for categories that DO have an order of their own —
 * the stages of a pipeline, the steps of a forecast. Here the darkening is
 * the order, not the size, so it says something the column height does not.
 */
const OrdinalColumns: React.FC<{
  slices: SalesSlice[];
  format: (v: number) => string;
  countLabel: string;
  rtl: boolean;
}> = ({ slices, format, countLabel, rtl }) => (
  <ResponsiveContainer width="100%" height={236}>
    <BarChart
      data={slices}
      margin={{ top: 20, right: 4, bottom: 0, left: 4 }}
      barCategoryGap="24%"
    >
      <XAxis
        dataKey="label"
        reversed={rtl}
        tickLine={false}
        axisLine={false}
        interval={0}
        height={46}
        tick={{ fill: "var(--sv-text-2)", fontSize: 11 }}
      />
      <YAxis hide orientation={rtl ? "right" : "left"} />
      <Tooltip
        cursor={{ fill: "var(--sv-grid)", fillOpacity: 0.45 }}
        content={<SalesTooltip format={format} countLabel={countLabel} />}
      />
      <Bar
        dataKey="value"
        maxBarSize={24}
        radius={[4, 4, 0, 0]}
        isAnimationActive={false}
      >
        {slices.map((slice, i) => (
          <Cell key={slice.key} fill={RAMP[Math.min(i, RAMP_STEPS - 1)]} />
        ))}
        <LabelList
          dataKey="value"
          position="top"
          formatter={(v: unknown) => format(Number(v) || 0)}
          style={{ fill: "var(--sv-text)", fontSize: 11, fontWeight: 500 }}
        />
      </Bar>
    </BarChart>
  </ResponsiveContainer>
);

export default function PlatformSalesDashboardPage() {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language === "ar";
  const rtl = i18n.dir() === "rtl";
  const compact = useCompact();
  const exact = useExact();
  const { canEoRecordType } = usePermissions();

  const { data: typesResponse, isLoading: typesLoading } = useEoRecordTypes();
  const recordType = useMemo(
    () => (typesResponse?.data ?? []).find((type) => type.key === TYPE_KEY),
    [typesResponse],
  );
  const { data: statesResponse } = useEoWorkflowStates(recordType?.workflow_id);
  const { fields } = useEoEffectiveFields(recordType?.id);

  const sourceLabel = useOptionLabels(fields, "source");
  const forecastLabel = useOptionLabels(fields, "forecast_category");
  const forecastOrder = useOptionOrder(fields, "forecast_category");
  const winLabel = useOptionLabels(fields, "win_reason");
  const lostLabel = useOptionLabels(fields, "lost_reason");

  const stageWeighted = useAggregate({
    groupBy: "state_id",
    metric: "sum",
    metricField: WEIGHTED_FIELD,
  });
  const stageGross = useAggregate({
    groupBy: "state_id",
    metric: "sum",
    metricField: GROSS_FIELD,
  });
  const byOwner = useAggregate({
    groupBy: "assigned_user_id",
    metric: "sum",
    metricField: WEIGHTED_FIELD,
  });
  const byTerritory = useAggregate({
    groupBy: "territory",
    metric: "sum",
    metricField: WEIGHTED_FIELD,
  });
  const bySource = useAggregate({ groupBy: "source" });
  const byForecast = useAggregate({
    groupBy: "forecast_category",
    metric: "sum",
    metricField: WEIGHTED_FIELD,
  });
  const byWinReason = useAggregate({ groupBy: "win_reason" });
  const byLostReason = useAggregate({ groupBy: "lost_reason" });

  /**
   * The stages, in the workflow's own order, each carrying both figures.
   *
   * Ordered from the workflow rather than from the aggregate: a pipeline read
   * largest-stage-first is not a pipeline, and the aggregate returns only the
   * stages that hold something, so an empty stage would silently vanish from
   * the middle of the funnel.
   */
  const stages = useMemo(() => {
    const weighted = new Map(
      (stageWeighted.data?.data ?? []).map((r) => [r.group_id || r.group, r]),
    );
    const gross = new Map(
      (stageGross.data?.data ?? []).map((r) => [r.group_id || r.group, r]),
    );
    return (statesResponse?.data ?? []).map((state) => ({
      id: state.id,
      code: state.code,
      name: isArabic && state.name_ar ? state.name_ar : state.name,
      isClosed: state.state_type === "terminal",
      count: weighted.get(state.id)?.count ?? 0,
      weighted: weighted.get(state.id)?.value ?? 0,
      gross: gross.get(state.id)?.value ?? 0,
    }));
  }, [stageWeighted.data, stageGross.data, statesResponse, isArabic]);

  const open = useMemo(() => stages.filter((s) => !s.isClosed), [stages]);
  const won = useMemo(() => stages.find((s) => s.code === WON_CODE), [stages]);
  const lost = useMemo(
    () => stages.find((s) => s.code === LOST_CODE),
    [stages],
  );

  const openGross = open.reduce((sum, s) => sum + s.gross, 0);
  const openWeighted = open.reduce((sum, s) => sum + s.weighted, 0);
  const openCount = open.reduce((sum, s) => sum + s.count, 0);
  const closedCount = (won?.count ?? 0) + (lost?.count ?? 0);
  const winRate =
    closedCount > 0
      ? Math.round(((won?.count ?? 0) / closedCount) * 100)
      : null;

  /**
   * EVERY open stage, including the ones holding nothing.
   *
   * A funnel with its empty stages left out is not a funnel: a stage that
   * nothing has reached is a fact about the pipeline, and dropping it closes
   * the gap so the remaining stages look adjacent when they are not.
   */
  const stageSlices: SalesSlice[] = useMemo(
    () =>
      open.map((s) => ({
        key: s.id,
        label: s.name,
        value: s.weighted,
        count: s.count,
      })),
    [open],
  );
  /** Nothing anywhere is still nothing, and gets the empty state. */
  const stagesHaveValue = stageSlices.some((s) => s.value > 0);

  const otherLabel = t("crm.salesDashboard.other", { defaultValue: "Other" });

  const owners = useMemo(() => {
    const { slices, unset } = toSlices(
      byOwner.data?.data,
      (r) => r.group,
      false,
    );
    return { slices: ranked(slices, RANKED_LIMIT, otherLabel), unset };
  }, [byOwner.data, otherLabel]);

  const territories = useMemo(() => {
    const { slices, unset } = toSlices(
      byTerritory.data?.data,
      (r) => r.group,
      false,
    );
    return { slices: ranked(slices, RANKED_LIMIT, otherLabel), unset };
  }, [byTerritory.data, otherLabel]);

  // Five ramp steps is the whole ramp, so the fifth block is where the tail
  // goes: a sixth would have to repeat a colour it does not mean.
  const sources = useMemo(() => {
    const { slices, unset } = toSlices(
      bySource.data?.data,
      (r) => sourceLabel(r.group),
      true,
    );
    return { slices: ranked(slices, RAMP_STEPS, otherLabel), unset };
  }, [bySource.data, sourceLabel, otherLabel]);

  const forecast = useMemo(() => {
    const { slices, unset } = toSlices(
      byForecast.data?.data,
      (r) => forecastLabel(r.group),
      false,
    );
    // The declared order of the dropdown, not the size of the bars: pipeline
    // through commit to closed is a scale, and sorting it by value would
    // throw away the only thing that makes it one.
    const ordered = [...slices].sort(
      (a, b) =>
        (forecastOrder.get(a.key) ?? 99) - (forecastOrder.get(b.key) ?? 99),
    );
    return { slices: ordered, unset };
  }, [byForecast.data, forecastLabel, forecastOrder]);

  const winReasons = useMemo(() => {
    const { slices } = toSlices(
      byWinReason.data?.data,
      (r) => winLabel(r.group),
      true,
    );
    return ranked(slices, RANKED_LIMIT, otherLabel);
  }, [byWinReason.data, winLabel, otherLabel]);

  const lostReasons = useMemo(() => {
    const { slices } = toSlices(
      byLostReason.data?.data,
      (r) => lostLabel(r.group),
      true,
    );
    return ranked(slices, RANKED_LIMIT, otherLabel);
  }, [byLostReason.data, lostLabel, otherLabel]);

  const notSet = (n: number) =>
    n > 0
      ? t("crm.salesDashboard.notSet", {
          count: n,
          defaultValue: "{{count}} not filled in",
        })
      : undefined;

  const countHeading = t("crm.salesDashboard.deals", {
    defaultValue: "Deals",
  });
  const valueHeading = t("crm.salesDashboard.weighted", {
    defaultValue: "Weighted value",
  });

  if (typesLoading) {
    return (
      <div className="flex items-center justify-center p-12">
        <span className="text-sm text-[hsl(var(--muted-foreground))]">
          {t("common.loading", { defaultValue: "Loading…" })}
        </span>
      </div>
    );
  }

  if (!recordType || !canEoRecordType(TYPE_KEY, "view")) {
    return (
      <div className="p-6">
        <div className="flex items-center gap-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-4 text-sm text-[hsl(var(--muted-foreground))]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {t("crm.salesDashboard.noAccess", {
            defaultValue:
              "This dashboard reads the opportunity register, which is not available to you.",
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-5">
      <style>{SALES_VIZ_STYLE}</style>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[hsl(var(--foreground))]">
            {t("crm.salesDashboard.title", { defaultValue: "Sales dashboard" })}
          </h1>
          <p className="mt-0.5 text-sm text-[hsl(var(--muted-foreground))]">
            {t("crm.salesDashboard.subtitle", {
              defaultValue:
                "Every figure counted in the database, over the opportunities you can see.",
            })}
          </p>
        </div>
        <Link
          to={`/platform/${TYPE_KEY}/pipeline`}
          className="inline-flex items-center gap-2 rounded-lg border border-[hsl(var(--border))] px-3 py-2 text-sm text-[hsl(var(--foreground))] transition-colors hover:border-[hsl(var(--primary)/0.6)]"
        >
          <KanbanSquare className="h-4 w-4" />
          {t("crm.pipeline.title", { defaultValue: "Pipeline" })}
        </Link>
      </div>

      {/* The one number the page leads with, then the figures that qualify it.
          Open pipeline is the gross worth of everything still in play; the
          weighted figure beside it is the same deals after their stage's own
          probability, which is the number a forecast is actually built on. */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-4 sm:col-span-2">
          <p className="text-xs font-medium text-[hsl(var(--muted-foreground))]">
            {t("crm.salesDashboard.openPipeline", {
              defaultValue: "Open pipeline",
            })}
          </p>
          <p className="mt-1 text-5xl font-semibold leading-tight text-[hsl(var(--primary))]">
            {compact(openGross)}
          </p>
          <p className="mt-1 text-xs text-[hsl(var(--muted-foreground))]">
            {t("crm.salesDashboard.openCount", {
              count: openCount,
              defaultValue: "{{count}} open opportunities",
            })}
          </p>
        </div>
        <StatTile
          label={t("crm.salesDashboard.weightedForecast", {
            defaultValue: "Weighted forecast",
          })}
          value={compact(openWeighted)}
          hint={t("crm.salesDashboard.weightedHint", {
            defaultValue: "Open deals at their stage probability",
          })}
        />
        <StatTile
          label={t("crm.salesDashboard.winRate", { defaultValue: "Win rate" })}
          value={winRate === null ? "—" : `${winRate}%`}
          hint={
            closedCount > 0
              ? t("crm.salesDashboard.closedCount", {
                  count: closedCount,
                  defaultValue: "of {{count}} closed",
                })
              : t("crm.salesDashboard.noneClosed", {
                  defaultValue: "Nothing closed yet",
                })
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          className="lg:col-span-2"
          title={t("crm.salesDashboard.byStage", {
            defaultValue: "Weighted pipeline by stage",
          })}
          subtitle={t("crm.salesDashboard.byStageSub", {
            defaultValue: "Open stages, in the order the workflow runs them",
          })}
          slices={stagesHaveValue ? stageSlices : []}
          valueHeading={valueHeading}
          format={exact}
          isLoading={stageWeighted.isLoading}
          isFetching={stageWeighted.isFetching}
          isError={stageWeighted.isError}
          emptyText={t("crm.salesDashboard.emptyStage", {
            defaultValue: "No open opportunity carries a value yet.",
          })}
        >
          <OrdinalColumns
            slices={stageSlices}
            format={compact}
            countLabel={countHeading}
            rtl={rtl}
          />
        </ChartCard>

        <ChartCard
          title={t("crm.salesDashboard.byOwner", {
            defaultValue: "Pipeline by owner",
          })}
          subtitle={t("crm.salesDashboard.weightedSub", {
            defaultValue: "Weighted value",
          })}
          note={notSet(owners.unset)}
          slices={owners.slices}
          valueHeading={valueHeading}
          format={exact}
          isLoading={byOwner.isLoading}
          isFetching={byOwner.isFetching}
          isError={byOwner.isError}
          emptyText={t("crm.salesDashboard.emptyOwner", {
            defaultValue: "No opportunity has an owner and a value yet.",
          })}
        >
          <RankedBars
            slices={owners.slices}
            format={compact}
            countLabel={countHeading}
          />
        </ChartCard>

        <ChartCard
          title={t("crm.salesDashboard.byTerritory", {
            defaultValue: "Pipeline by territory",
          })}
          subtitle={t("crm.salesDashboard.weightedSub", {
            defaultValue: "Weighted value",
          })}
          note={notSet(territories.unset)}
          slices={territories.slices}
          valueHeading={valueHeading}
          format={exact}
          isLoading={byTerritory.isLoading}
          isFetching={byTerritory.isFetching}
          isError={byTerritory.isError}
          emptyText={t("crm.salesDashboard.emptyTerritory", {
            defaultValue: "No opportunity names a territory yet.",
          })}
        >
          <RankedBars
            slices={territories.slices}
            format={compact}
            countLabel={countHeading}
          />
        </ChartCard>

        <ChartCard
          title={t("crm.salesDashboard.bySource", {
            defaultValue: "Where opportunities come from",
          })}
          subtitle={t("crm.salesDashboard.bySourceSub", {
            defaultValue: "Share of open and closed deals",
          })}
          note={notSet(sources.unset)}
          slices={sources.slices}
          valueHeading={countHeading}
          format={exact}
          isLoading={bySource.isLoading}
          isFetching={bySource.isFetching}
          isError={bySource.isError}
          emptyText={t("crm.salesDashboard.emptySource", {
            defaultValue: "No opportunity records a source yet.",
          })}
        >
          <SegmentedBar slices={sources.slices} format={exact} />
        </ChartCard>

        <ChartCard
          title={t("crm.salesDashboard.byForecast", {
            defaultValue: "Forecast category",
          })}
          subtitle={t("crm.salesDashboard.byForecastSub", {
            defaultValue: "Weighted value, in the order the scale runs",
          })}
          note={notSet(forecast.unset)}
          slices={forecast.slices}
          valueHeading={valueHeading}
          format={exact}
          isLoading={byForecast.isLoading}
          isFetching={byForecast.isFetching}
          isError={byForecast.isError}
          emptyText={t("crm.salesDashboard.emptyForecast", {
            defaultValue: "No opportunity carries a forecast category yet.",
          })}
        >
          <OrdinalColumns
            slices={forecast.slices}
            format={compact}
            countLabel={countHeading}
            rtl={rtl}
          />
        </ChartCard>

        {/* Won and lost are two different questions, each with its own set of
            answers, so they are two charts rather than one with two poles.
            The colours say good and bad, and the headings say it too: nothing
            here rests on telling green from red. */}
        <ChartCard
          className="lg:col-span-2"
          title={t("crm.salesDashboard.reasons", {
            defaultValue: "Why deals close",
          })}
          subtitle={t("crm.salesDashboard.reasonsSub", {
            defaultValue: "Counted on the deals that have closed",
          })}
          slices={[...winReasons, ...lostReasons]}
          valueHeading={countHeading}
          format={exact}
          isLoading={byWinReason.isLoading || byLostReason.isLoading}
          isFetching={byWinReason.isFetching || byLostReason.isFetching}
          isError={byWinReason.isError || byLostReason.isError}
          emptyText={t("crm.salesDashboard.emptyReasons", {
            defaultValue:
              "Nothing has been won or lost yet, so there is no reason to show.",
          })}
        >
          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-[hsl(var(--foreground))]">
                <TrendingUp className="h-3.5 w-3.5" aria-hidden />
                {t("crm.salesDashboard.whyWon", { defaultValue: "Why we won" })}
              </p>
              {winReasons.length === 0 ? (
                <p className="text-xs text-[hsl(var(--muted-foreground))]">
                  {t("crm.salesDashboard.noWins", {
                    defaultValue: "No deal has been won yet.",
                  })}
                </p>
              ) : (
                <RankedBars
                  slices={winReasons}
                  format={exact}
                  countLabel={countHeading}
                  valueIsCount
                  fill="var(--sv-won)"
                />
              )}
            </div>
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-[hsl(var(--foreground))]">
                <TrendingDown className="h-3.5 w-3.5" aria-hidden />
                {t("crm.salesDashboard.whyLost", {
                  defaultValue: "Why we lost",
                })}
              </p>
              {lostReasons.length === 0 ? (
                <p className="text-xs text-[hsl(var(--muted-foreground))]">
                  {t("crm.salesDashboard.noLosses", {
                    defaultValue: "No deal has been lost yet.",
                  })}
                </p>
              ) : (
                <RankedBars
                  slices={lostReasons}
                  format={exact}
                  countLabel={countHeading}
                  valueIsCount
                  fill="var(--sv-lost)"
                />
              )}
            </div>
          </div>
        </ChartCard>
      </div>
    </div>
  );
}
