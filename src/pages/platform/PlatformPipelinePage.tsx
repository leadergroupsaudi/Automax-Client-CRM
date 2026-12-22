import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, Loader2 } from "lucide-react";
import { reportApi } from "@/api/admin";
import {
  useEoRecords,
  useEoRecordTypes,
  useEoWorkflowStates,
} from "@/hooks/useEoRecords";
import { cn } from "@/lib/utils";
import type {
  PlatformRecord,
  PlatformRecordType,
} from "@/types/platformRecord";

/**
 * A register answers "which records". A pipeline answers "where is the work,
 * and how much is in each place" — the question anyone running a sales team
 * asks first, and the one a list of rows makes you answer by hand.
 *
 * The COLUMN TOTALS come from the aggregate endpoint, not from the cards: the
 * cards are a page, and a page sums to the wrong number while looking like the
 * right one. The cards are the newest records in each stage, and a column says
 * so when it is holding more than it is showing.
 */

// The board totals the first of these the type actually has. A pipeline is
// about value, but only some types carry one, and a board of bare counts is
// still a board worth having.
const VALUE_FIELDS = [
  "weighted_value",
  "expected_value_base",
  "expected_value",
];

// How many cards a column shows. The count above it is the real one.
const CARDS_PER_COLUMN = 50;

interface Column {
  id: string;
  name: string;
  color?: string;
  count: number;
  value: number | null;
  records: PlatformRecord[];
}

function formatValue(value: number, locale: string) {
  return new Intl.NumberFormat(locale === "ar" ? "ar-SA" : "en-US", {
    maximumFractionDigits: 0,
  }).format(value);
}

export default function PlatformPipelinePage() {
  const { typeKey = "" } = useParams<{ typeKey: string }>();
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language === "ar";

  const { data: typesResponse, isLoading: typesLoading } = useEoRecordTypes();
  const recordType: PlatformRecordType | undefined = useMemo(
    () => (typesResponse?.data ?? []).find((type) => type.key === typeKey),
    [typesResponse, typeKey],
  );

  // The workflow's own states, so an empty stage is still a column. This
  // endpoint needs a permission the engine does not imply and may refuse; the
  // board then falls back to the stages the aggregate found, which is every
  // stage holding something.
  const { data: statesResponse } = useEoWorkflowStates(recordType?.workflow_id);

  const { data: records, isLoading: recordsLoading } = useEoRecords(
    {
      record_type_id: recordType ? [recordType.id] : [],
      limit: 100,
      sort_by: "updated_at",
      sort_dir: "desc",
    },
    { enabled: !!recordType },
  );

  // Which value field this type actually carries, decided from the records
  // rather than guessed: the aggregate refuses a sum over a field the type
  // does not have, and a board of bare counts is better than an error.
  const metricField = useMemo(() => {
    const rows = records?.data ?? [];
    return VALUE_FIELDS.find((field) =>
      rows.some((row) => row.values?.[field] != null),
    );
  }, [records]);

  const {
    data: totals,
    isLoading: totalsLoading,
    error: totalsError,
  } = useQuery({
    queryKey: ["reports", "aggregate", typeKey, metricField ?? "count"],
    queryFn: () =>
      reportApi.aggregate({
        data_source: typeKey,
        group_by: "state_id",
        metric: metricField ? "sum" : "count",
        metric_field: metricField,
      }),
    enabled: !!typeKey && !!recordType,
  });

  const columns: Column[] = useMemo(() => {
    const rows = totals?.data ?? [];
    const byStateId = new Map(
      rows.map((row) => [row.group_id ?? row.group, row]),
    );
    const cards = new Map<string, PlatformRecord[]>();
    for (const record of records?.data ?? []) {
      const key = record.state_id ?? "";
      cards.set(key, [...(cards.get(key) ?? []), record]);
    }

    const states = statesResponse?.data ?? [];
    if (states.length > 0) {
      return states.map((state) => {
        const row = byStateId.get(state.id);
        return {
          id: state.id,
          name: isArabic && state.name_ar ? state.name_ar : state.name,
          color: state.color,
          count: row?.count ?? 0,
          value: row?.value ?? null,
          records: cards.get(state.id) ?? [],
        };
      });
    }

    // No workflow states available: show what the aggregate found, which is
    // every stage that holds something.
    return rows.map((row) => ({
      id: row.group_id ?? row.group,
      name: row.group,
      count: row.count,
      value: row.value,
      records: cards.get(row.group_id ?? "") ?? [],
    }));
  }, [totals, records, statesResponse, isArabic]);

  const grandTotal = useMemo(
    () => columns.reduce((sum, column) => sum + (column.value ?? 0), 0),
    [columns],
  );
  const grandCount = useMemo(
    () => columns.reduce((sum, column) => sum + column.count, 0),
    [columns],
  );

  if (typesLoading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="w-6 h-6 animate-spin text-[hsl(var(--muted-foreground))]" />
      </div>
    );
  }

  if (!recordType) {
    return (
      <div className="flex items-center gap-2 p-6 text-[hsl(var(--muted-foreground))]">
        <AlertCircle className="w-5 h-5" />
        {t("platform.pipeline.unknownType", {
          typeKey,
          defaultValue: "There is no record type called {{typeKey}}.",
        })}
      </div>
    );
  }

  const typeName =
    isArabic && recordType.name_ar ? recordType.name_ar : recordType.name;

  return (
    <div className="p-6 space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[hsl(var(--foreground))]">
            {t("platform.pipeline.title", {
              type: typeName,
              defaultValue: "{{type}} pipeline",
            })}
          </h1>
          <p className="text-sm text-[hsl(var(--muted-foreground))] mt-0.5">
            {t("platform.pipeline.subtitle", {
              count: grandCount,
              defaultValue: "{{count}} records across every stage",
            })}
          </p>
        </div>
        {metricField && (
          <div className="text-right">
            <p className="text-xs uppercase tracking-wide text-[hsl(var(--muted-foreground))]">
              {t("platform.pipeline.total", { defaultValue: "Total" })}
            </p>
            <p className="text-2xl font-semibold text-[hsl(var(--primary))]">
              {formatValue(grandTotal, i18n.language)}
            </p>
          </div>
        )}
      </div>

      {totalsError && (
        <div className="flex items-center gap-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-3 text-sm text-[hsl(var(--muted-foreground))]">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {t("platform.pipeline.totalsFailed", {
            defaultValue:
              "Stage totals could not be loaded, so the columns show only the records on this page.",
          })}
        </div>
      )}

      {(totalsLoading || recordsLoading) && columns.length === 0 ? (
        <div className="flex items-center justify-center p-12">
          <Loader2 className="w-6 h-6 animate-spin text-[hsl(var(--muted-foreground))]" />
        </div>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {columns.map((column) => (
            <section
              key={column.id}
              className="flex w-72 shrink-0 flex-col rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.35)]"
            >
              <header className="border-b border-[hsl(var(--border))] p-3">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{
                      backgroundColor: column.color || "hsl(var(--primary))",
                    }}
                  />
                  <h2 className="flex-1 truncate text-sm font-semibold text-[hsl(var(--foreground))]">
                    {column.name}
                  </h2>
                  <span className="rounded-full bg-[hsl(var(--background))] px-2 py-0.5 text-xs font-medium text-[hsl(var(--muted-foreground))]">
                    {column.count}
                  </span>
                </div>
                {column.value != null && (
                  <p className="mt-1 text-lg font-semibold text-[hsl(var(--primary))]">
                    {formatValue(column.value, i18n.language)}
                  </p>
                )}
              </header>

              <div className="flex flex-col gap-2 p-2">
                {column.records.slice(0, CARDS_PER_COLUMN).map((record) => (
                  <Link
                    key={record.id}
                    to={`/platform/${typeKey}/${record.id}`}
                    className={cn(
                      "rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-3",
                      "transition-colors hover:border-[hsl(var(--primary)/0.6)]",
                    )}
                  >
                    <p className="truncate text-sm font-medium text-[hsl(var(--foreground))]">
                      {(isArabic ? record.subject_ar : record.subject_en) ||
                        record.subject_ar ||
                        record.reference}
                    </p>
                    <p className="mt-1 text-xs text-[hsl(var(--muted-foreground))]">
                      {record.reference}
                    </p>
                    {metricField && record.values?.[metricField] != null && (
                      <p className="mt-1 text-sm font-semibold text-[hsl(var(--primary))]">
                        {formatValue(
                          Number(record.values[metricField]),
                          i18n.language,
                        )}
                      </p>
                    )}
                  </Link>
                ))}

                {column.count === 0 && (
                  <p className="p-3 text-center text-xs text-[hsl(var(--muted-foreground))]">
                    {t("platform.pipeline.empty", {
                      defaultValue: "Nothing here",
                    })}
                  </p>
                )}

                {/* The count above is the stage's; these cards are a page of
                    it. Say so rather than letting the column look complete. */}
                {column.count > column.records.length && (
                  <p className="p-2 text-center text-xs text-[hsl(var(--muted-foreground))]">
                    {t("platform.pipeline.showing", {
                      shown: Math.min(column.records.length, CARDS_PER_COLUMN),
                      total: column.count,
                      defaultValue: "Showing {{shown}} of {{total}}",
                    })}
                  </p>
                )}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
