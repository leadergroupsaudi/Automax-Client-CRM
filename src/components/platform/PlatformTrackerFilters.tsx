import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Search, X } from "lucide-react";
import { MultiSelect } from "../ui/MultiSelect";
import { MultiTreeSelect } from "../ui/MultiTreeSelect";
import type { TreeNode } from "../ui/HierarchicalTreeSelect";
import {
  useEoDepartmentDirectory,
  useEoRecordTypes,
  useEoUserDirectory,
} from "../../hooks/useEoRecords";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import {
  platformDepartmentTreeNodes,
  platformUserDisplayName,
  flattenEoDepartments,
} from "../../lib/platformDirectory";
import type { User } from "../../types";
import {
  EO_TRACKER_STATUSES,
  EO_TRACKER_STATUS_I18N,
  hasEoTrackerFilters,
  isEoDueRangeInverted,
} from "../../lib/platformTrackerFilters";
import type {
  PlatformTrackerListFilter,
  PlatformTrackerStatus,
} from "../../types/platformTracker";

/** The commitment kinds the tracker lists, in display order. */
const TRACKER_TYPE_KEYS = ["platform_assignment", "platform_task"] as const;
const TRACKER_TYPE_FALLBACK: Record<string, string> = {
  platform_assignment: "Assignment",
  platform_task: "Task",
};

type ArrayKey = "status" | "record_type_key" | "body_id" | "responsible_id";

interface PlatformTrackerFiltersProps {
  filters: PlatformTrackerListFilter;
  // eslint-disable-next-line no-unused-vars
  onChange: (next: PlatformTrackerListFilter) => void;
}

const inputClass =
  "w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-ring focus:border-transparent outline-none";
const labelClass =
  "block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1";

/**
 * Filter bar for the follow-up tracker (GET /platform-records/tracker). Mirrors
 * PlatformRecordFilters' look; the multi-valued filters map 1:1 to the endpoint's
 * repeatable keys. Every change resets to page 1.
 */
export const PlatformTrackerFilters: React.FC<PlatformTrackerFiltersProps> = ({
  filters,
  onChange,
}) => {
  const { t } = useTranslation();
  const localize = useLocalizedField();

  const typesQuery = useEoRecordTypes();
  const usersQuery = useEoUserDirectory();
  const departmentsQuery = useEoDepartmentDirectory();

  const update = (patch: Partial<PlatformTrackerListFilter>) =>
    onChange({ ...filters, ...patch, page: 1 });
  const setArray = (key: ArrayKey, values: string[]) =>
    update({ [key]: values.length ? values : undefined });

  const statusLabel = (s: PlatformTrackerStatus) =>
    t(EO_TRACKER_STATUS_I18N[s].key, EO_TRACKER_STATUS_I18N[s].fallback);

  const statusOptions = EO_TRACKER_STATUSES.map((s) => ({
    value: s,
    label: statusLabel(s),
  }));

  const typeLabel = useMemo(() => {
    const byKey = new Map(
      (typesQuery.data?.data ?? []).map((rt) => [rt.key, rt]),
    );
    return (key: string) => {
      const rt = byKey.get(key);
      return rt
        ? localize(rt as unknown as Record<string, unknown>, "name") || rt.name
        : (TRACKER_TYPE_FALLBACK[key] ?? key);
    };
  }, [typesQuery.data, localize]);
  const typeOptions = TRACKER_TYPE_KEYS.map((k) => ({
    value: k,
    label: typeLabel(k),
  }));

  const users = useMemo(
    () =>
      ((usersQuery.data?.data ?? []) as User[]).filter(
        (u) => u.is_active !== false,
      ),
    [usersQuery.data],
  );
  const userOptions = useMemo(
    () =>
      users.map((u) => ({
        value: u.id,
        label: platformUserDisplayName(u),
        description: u.email,
      })),
    [users],
  );

  const departments = useMemo(
    () => departmentsQuery.data?.data ?? [],
    [departmentsQuery.data],
  );
  const departmentTree = useMemo(
    () => platformDepartmentTreeNodes(departments) as unknown as TreeNode[],
    [departments],
  );
  const departmentName = useMemo(() => {
    const byId = new Map(
      flattenEoDepartments(departments).map((d) => [d.id, d]),
    );
    return (id: string) => {
      const d = byId.get(id);
      return d
        ? localize(d as unknown as Record<string, unknown>, "name") || d.name
        : id;
    };
  }, [departments, localize]);
  const userName = (id: string) => {
    const u = users.find((x) => x.id === id);
    return u ? platformUserDisplayName(u) : id;
  };

  const rangeInverted = isEoDueRangeInverted(filters);
  const active = hasEoTrackerFilters(filters);

  const clearAll = () => onChange({ page: 1, limit: filters.limit });

  // One chip per selected value, so each can be removed on its own.
  type Chip = { id: string; label: string; value: string; remove: () => void };
  const chips: Chip[] = [];
  if (filters.search?.trim()) {
    chips.push({
      id: "search",
      label: t("common.search", "Search"),
      value: filters.search.trim(),
      remove: () => update({ search: undefined }),
    });
  }
  const pushArray = (
    key: ArrayKey,
    label: string,
    // eslint-disable-next-line no-unused-vars
    display: (v: string) => string,
  ) => {
    const values = (filters[key] ?? []) as string[];
    for (const v of values) {
      chips.push({
        id: `${key}:${v}`,
        label,
        value: display(v),
        remove: () =>
          setArray(
            key,
            values.filter((x) => x !== v),
          ),
      });
    }
  };
  pushArray("status", t("platform.tracker.filters.status", "Status"), (v) =>
    statusLabel(v as PlatformTrackerStatus),
  );
  pushArray(
    "record_type_key",
    t("platform.tracker.filters.type", "Type"),
    typeLabel,
  );
  pushArray(
    "body_id",
    t("platform.tracker.filters.body", "Body"),
    departmentName,
  );
  pushArray(
    "responsible_id",
    t("platform.tracker.filters.responsible", "Responsible"),
    userName,
  );
  if (filters.due_from) {
    chips.push({
      id: "due_from",
      label: t("platform.tracker.filters.dueFrom", "Due from"),
      value: filters.due_from,
      remove: () => update({ due_from: undefined }),
    });
  }
  if (filters.due_to) {
    chips.push({
      id: "due_to",
      label: t("platform.tracker.filters.dueTo", "Due to"),
      value: filters.due_to,
      remove: () => update({ due_to: undefined }),
    });
  }

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-4 space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
        {/* Search */}
        <div className="sm:col-span-2">
          <label htmlFor="platform-tracker-search" className={labelClass}>
            {t("common.search", "Search")}
          </label>
          <div className="relative">
            <Search className="absolute ltr:left-3 rtl:right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              id="platform-tracker-search"
              type="text"
              value={filters.search ?? ""}
              onChange={(e) => update({ search: e.target.value || undefined })}
              placeholder={t(
                "platform.tracker.searchPlaceholder",
                "Search by reference or subject…",
              )}
              className={`${inputClass} ltr:pl-10 rtl:pr-10`}
            />
          </div>
        </div>

        {/* Status */}
        <div>
          <span className={labelClass}>
            {t("platform.tracker.filters.status", "Status")}
          </span>
          <MultiSelect
            options={statusOptions}
            value={filters.status ?? []}
            onChange={(v) => setArray("status", v)}
            placeholder={t(
              "platform.tracker.filters.allStatuses",
              "All statuses",
            )}
            maxTagCount={1}
          />
        </div>

        {/* Type */}
        <div>
          <span className={labelClass}>
            {t("platform.tracker.filters.type", "Type")}
          </span>
          <MultiSelect
            options={typeOptions}
            value={filters.record_type_key ?? []}
            onChange={(v) => setArray("record_type_key", v)}
            placeholder={t("platform.tracker.filters.allTypes", "All types")}
            maxTagCount={1}
          />
        </div>

        {/*
          Body — only where the deployment HAS bodies. A CRM has none, so this
          was a control whose list was empty and whose only possible effect was
          to narrow the page to nothing.
        */}
        {departmentTree.length > 0 && (
          <div>
            <span className={labelClass}>
              {t("platform.tracker.filters.body", "Body")}
            </span>
            <MultiTreeSelect
              data={departmentTree}
              selectedIds={filters.body_id ?? []}
              onSelectionChange={(ids) => setArray("body_id", ids)}
              placeholder={t(
                "platform.tracker.filters.allBodies",
                "All bodies",
              )}
              maxTags={1}
            />
          </div>
        )}

        {/* Responsible */}
        <div>
          <span className={labelClass}>
            {t("platform.tracker.filters.responsible", "Responsible")}
          </span>
          <MultiSelect
            options={userOptions}
            value={filters.responsible_id ?? []}
            onChange={(v) => setArray("responsible_id", v)}
            placeholder={t("platform.tracker.filters.anyone", "Anyone")}
            searchable
            maxTagCount={1}
          />
        </div>

        {/* Due date range */}
        <div>
          <label htmlFor="platform-tracker-due-from" className={labelClass}>
            {t("platform.tracker.filters.dueFrom", "Due from")}
          </label>
          <input
            id="platform-tracker-due-from"
            type="date"
            value={filters.due_from ?? ""}
            max={filters.due_to || undefined}
            onChange={(e) => update({ due_from: e.target.value || undefined })}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="platform-tracker-due-to" className={labelClass}>
            {t("platform.tracker.filters.dueTo", "Due to")}
          </label>
          <input
            id="platform-tracker-due-to"
            type="date"
            value={filters.due_to ?? ""}
            min={filters.due_from || undefined}
            onChange={(e) => update({ due_to: e.target.value || undefined })}
            className={inputClass}
          />
        </div>
      </div>

      {rangeInverted && (
        <p className="text-sm text-amber-700 dark:text-amber-400">
          {t(
            "platform.tracker.filters.invalidRange",
            "“Due from” is after “Due to”, so the date range is ignored.",
          )}
        </p>
      )}

      {(chips.length > 0 || active) && (
        <div className="flex flex-wrap items-center gap-2">
          {chips.map((chip) => (
            <span
              key={chip.id}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary"
            >
              <span className="opacity-70">{chip.label}:</span>
              {chip.value}
              <button
                type="button"
                onClick={chip.remove}
                className="hover:opacity-70"
                aria-label={t("common.remove", "Remove")}
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          {active && (
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-600 rounded-full hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              <X className="w-3 h-3" />
              {t("platform.tracker.filters.clearAll", "Clear all")}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default PlatformTrackerFilters;
