import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEoTrackerList } from "../../hooks/useEoTracker";
import { useDebounce } from "../../hooks/useDebounce";
import { PlatformExecutionTracker } from "../../components/platform/PlatformExecutionTracker";
import { PlatformTrackerFilters } from "../../components/platform/PlatformTrackerFilters";
import {
  hasEoTrackerFilters,
  isEoDueRangeInverted,
} from "../../lib/platformTrackerFilters";
import type { PlatformTrackerListFilter } from "../../types/platformTracker";

const PAGE_SIZE = 25;

/**
 * /platform/executive-tracker — one list across every register: every Assignment
 * and Task the caller may see, sorted by due date. Backed by
 * GET /platform-records/tracker (AMAX-4709).
 */
export const PlatformExecutiveTrackerPage: React.FC = () => {
  const { t } = useTranslation();
  const [filters, setFilters] = useState<PlatformTrackerListFilter>({
    page: 1,
    limit: PAGE_SIZE,
  });
  const page = filters.page ?? 1;
  const limit = filters.limit ?? PAGE_SIZE;
  const setPage = (next: number) => setFilters((f) => ({ ...f, page: next }));

  // The search box is debounced so typing does not fire a request per key;
  // every other filter applies at once. A backwards date range is dropped
  // rather than sent (the filter bar explains why).
  const debouncedSearch = useDebounce(filters.search ?? "", 300);
  const query = useMemo<PlatformTrackerListFilter>(() => {
    const inverted = isEoDueRangeInverted(filters);
    return {
      ...filters,
      search: debouncedSearch.trim() || undefined,
      due_from: inverted ? undefined : filters.due_from,
      due_to: inverted ? undefined : filters.due_to,
    };
  }, [filters, debouncedSearch]);

  const { data, isLoading, error, isFetching } = useEoTrackerList(query);

  const items = data?.data?.items ?? [];
  const total = data?.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {t("platform.tracker.title", "Executive Tracker")}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {t(
              "platform.tracker.subtitle",
              "Every commitment under this office, sorted by due date.",
            )}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 px-3 py-2 text-sm">
          <span className="text-slate-500 dark:text-slate-400">
            {t("platform.tracker.count", "Count")}:
          </span>{" "}
          <span className="font-semibold text-slate-900 dark:text-white">
            {total}
          </span>
        </div>
      </div>

      <PlatformTrackerFilters filters={filters} onChange={setFilters} />

      <PlatformExecutionTracker
        rows={items}
        isLoading={isLoading}
        error={error}
        emptyMessage={
          hasEoTrackerFilters(filters)
            ? t(
                "platform.tracker.filters.noMatch",
                "No commitments match these filters.",
              )
            : undefined
        }
      />

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-slate-600 dark:text-slate-300">
          <div>
            {t("platform.tracker.pageOf", {
              page,
              totalPages,
              defaultValue: `Page ${page} of ${totalPages}`,
            })}
            {isFetching && (
              <span className="ml-2 text-xs text-slate-400">
                {t("common.updating", "Updating…")}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page <= 1 || isFetching}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
              {t("common.previous", "Previous")}
            </button>
            <button
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              disabled={page >= totalPages || isFetching}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {t("common.next", "Next")}
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default PlatformExecutiveTrackerPage;
