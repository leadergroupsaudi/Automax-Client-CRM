import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import { useResolvedOptions } from "../../hooks/useLookupValues";
import { EO_COLUMN_KEYS } from "../../lib/platformFields";
import {
  platformActiveFilterCount,
  platformDueRangeInverted,
} from "../../lib/platformFilterQuery";
import type { User } from "../../types";
import type {
  PlatformFieldDefinition,
  PlatformRecordFilter,
  PlatformRecordType,
  PlatformWorkflowState,
} from "../../types/platformRecord";

/**
 * The register's filter bar, and the pipeline's.
 *
 * WHAT IS OFFERED HERE IS WHAT THE SERVER ALREADY ANSWERS. Every control maps
 * to a field of models.PlatformRecordFilter that the repository already turns
 * into a WHERE clause — nothing here needs a new endpoint, and nothing here
 * narrows the list in the browser. A filter applied to a page of ten rows
 * would be a lie told about a register of four hundred.
 *
 * TWO ROWS, BY HOW OFTEN THEY ARE REACHED FOR. Who owns it, what stage it is
 * in and when it is due are the questions a salesperson asks daily, so they
 * are visible. Priority and the record type's own dropdowns are a disclosure:
 * a type can declare a dozen of them, and a bar that showed every one would
 * push the records themselves off the screen.
 */

const PRIORITIES = ["normal", "high", "urgent"];

const inputClass =
  "w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-ring focus:border-transparent outline-none";

const labelClass =
  "block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1";

/** The dropdown field kinds worth filtering on: a closed set of codes. */
const FILTERABLE_KINDS = new Set(["dropdown", "radio", "status"]);

/**
 * A field whose values live in a COLUMN on platform_records, not in `values`.
 *
 * A type may declare a field whose key is one of the engine's own columns —
 * that is how a CRM type maps "Source" onto platform_records.source — and the
 * service writes it to the column, leaving `values->>'source'` null. Filtering
 * such a field as jsonb containment would therefore match NOTHING, silently:
 * an empty register that looks like an answer. These keys are filtered by
 * their column instead.
 */
const COLUMN_BACKED = new Set([
  "priority",
  "sensitivity",
  "source",
  "state_id",
  "assigned_user_id",
  "owning_body_id",
]);

/**
 * Column-backed keys the first row already offers under its own name. Showing
 * them again below would be the same filter twice, under two labels.
 */
const SHOWN_ABOVE = new Set(["state_id", "assigned_user_id", "owning_body_id"]);

const isColumnKey = (key: string) =>
  (EO_COLUMN_KEYS as readonly string[]).includes(key);

interface PlatformRecordFiltersProps {
  filters: PlatformRecordFilter;
  // eslint-disable-next-line no-unused-vars
  onChange: (updated: PlatformRecordFilter) => void;
  /** Selectable (non-abstract) record types. */
  recordTypes: PlatformRecordType[];
  /** Hidden when the register is already scoped to one type by its route. */
  showTypeFilter?: boolean;
  /** The directory, for the owner list. Absent means no owner filter. */
  users?: User[];
  /**
   * The scoped type's workflow states. The PIPELINE passes none: its columns
   * are the stages, and a stage filter there would empty the board's own axis.
   */
  states?: PlatformWorkflowState[];
  /** The scoped type's effective fields, for its own dropdown filters. */
  fields?: PlatformFieldDefinition[];
  /**
   * Whether to offer the search box. The PIPELINE sets this false: its column
   * totals come from the aggregate endpoint, whose filters are ANDed field
   * comparisons, and the register's search is an ILIKE across reference and
   * both subjects — there is no aggregate filter that means the same thing.
   * Offering it there would let the cards and the totals disagree, which is
   * the one thing a board must never do. The register has it, one click away.
   */
  showSearch?: boolean;
}

/**
 * One dropdown field as a filter.
 *
 * It is a component rather than a loop body because resolving a field's
 * options is a hook — some of them are a static list and some are a lookup
 * category fetched by code, and only the field itself knows which.
 */
const FieldFilter: React.FC<{
  field: PlatformFieldDefinition;
  value: string;
  // eslint-disable-next-line no-unused-vars
  onPick: (value: string) => void;
}> = ({ field, value, onPick }) => {
  const { t } = useTranslation();
  const localize = useLocalizedField();
  const { options } = useResolvedOptions(field);
  if (options.length === 0) return null;
  const label =
    localize(field as unknown as Record<string, unknown>, "label") ||
    field.label;
  return (
    <div className="min-w-[180px]">
      <label htmlFor={`platform-filter-f-${field.key}`} className={labelClass}>
        {label}
      </label>
      <select
        id={`platform-filter-f-${field.key}`}
        value={value}
        onChange={(e) => onPick(e.target.value)}
        className={inputClass}
      >
        <option value="">{t("platform.filters.any", "Any")}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
};

export const PlatformRecordFilters: React.FC<PlatformRecordFiltersProps> = ({
  filters,
  onChange,
  recordTypes,
  showTypeFilter = true,
  users,
  states,
  fields,
  showSearch = true,
}) => {
  const { t } = useTranslation();
  const localize = useLocalizedField();
  const [showMore, setShowMore] = useState(false);

  // Every filter change resets to page 1, as GoalFilters does: a filter that
  // left you on page 7 of a result that now has two pages shows nothing.
  const patch = (next: Partial<PlatformRecordFilter>) =>
    onChange({ ...filters, ...next, page: 1 });

  /** The array-valued filters each hold a single selection in this UI. */
  const pickOne = (key: keyof PlatformRecordFilter, value: string) =>
    patch({
      [key]: value ? [value] : undefined,
    } as Partial<PlatformRecordFilter>);

  /**
   * A declared field's filter. Column-backed keys go to the engine filter of
   * the same name; everything else is jsonb containment under `values`.
   */
  const pickField = (key: string, value: string) => {
    if (COLUMN_BACKED.has(key)) {
      pickOne(key as keyof PlatformRecordFilter, value);
      return;
    }
    const values = { ...(filters.values ?? {}) };
    if (value) values[key] = value;
    else delete values[key];
    patch({ values: Object.keys(values).length ? values : undefined });
  };

  const fieldValue = (key: string): string => {
    if (COLUMN_BACKED.has(key)) {
      const held = filters[key as keyof PlatformRecordFilter];
      return Array.isArray(held) ? ((held[0] as string) ?? "") : "";
    }
    return filters.values?.[key] ?? "";
  };

  const clearFilters = () =>
    onChange({
      page: 1,
      limit: filters.limit,
      record_type_id: filters.record_type_id,
      sort_by: filters.sort_by,
      sort_dir: filters.sort_dir,
    });

  const typeValue = showTypeFilter ? (filters.record_type_id?.[0] ?? "") : "";
  const priorityValue = filters.priority?.[0] ?? "";
  const ownerValue = filters.assigned_user_id?.[0] ?? "";
  const stateValue = filters.state_id?.[0] ?? "";

  const activeCount = platformActiveFilterCount({
    ...filters,
    // A route-pinned type is not a filter the reader chose, and a search box
    // that is not shown cannot be one either.
    record_type_id: showTypeFilter ? filters.record_type_id : undefined,
    search: showSearch ? filters.search : undefined,
  });
  const inverted = platformDueRangeInverted(filters);

  const fieldFilters = useMemo(
    () =>
      (fields ?? []).filter((f) => {
        if (!FILTERABLE_KINDS.has(f.kind)) return false;
        // Already in the first row under its own control.
        if (SHOWN_ABOVE.has(f.key)) return false;
        // A column key with no column filter cannot be narrowed at all, and a
        // control that quietly does nothing is worse than no control.
        if (isColumnKey(f.key) && !COLUMN_BACKED.has(f.key)) return false;
        return true;
      }),
    [fields],
  );

  /*
   * The engine's own priority, offered only when the TYPE does not declare a
   * priority field of its own. When it does, that field is column-backed, so
   * it narrows the very same column — and showing both would put two controls
   * labelled "Priority" side by side, as it did before this check.
   */
  const typeDeclaresPriority = fieldFilters.some((f) => f.key === "priority");

  const userName = (u: User) =>
    [u.first_name, u.last_name].filter(Boolean).join(" ") || u.username;

  /** The disclosure holds whatever is not in the first row. */
  const moreCount =
    (priorityValue ? 1 : 0) +
    (filters.source?.length ? 1 : 0) +
    (filters.sensitivity?.length ? 1 : 0) +
    Object.values(filters.values ?? {}).filter(Boolean).length;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-4 space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        {/* Search */}
        {showSearch && (
          <div className="flex-1 min-w-[220px]">
            <label htmlFor="platform-filter-search" className={labelClass}>
              {t("common.search")}
            </label>
            <div className="relative">
              <Search className="absolute ltr:left-3 rtl:right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                id="platform-filter-search"
                type="text"
                value={filters.search ?? ""}
                onChange={(e) => patch({ search: e.target.value || undefined })}
                placeholder={t(
                  "platform.filters.searchPlaceholder",
                  "Reference or subject…",
                )}
                className={`${inputClass} ltr:pl-10 rtl:pr-10`}
              />
            </div>
          </div>
        )}

        {/* Record type */}
        {showTypeFilter && (
          <div className="min-w-[180px]">
            <label htmlFor="platform-filter-type" className={labelClass}>
              {t("platform.filters.recordType", "Type")}
            </label>
            <select
              id="platform-filter-type"
              value={typeValue}
              onChange={(e) => pickOne("record_type_id", e.target.value)}
              className={inputClass}
            >
              <option value="">
                {t("platform.filters.allTypes", "All types")}
              </option>
              {recordTypes.map((rt) => (
                <option key={rt.id} value={rt.id}>
                  {localize(rt as unknown as Record<string, unknown>, "name") ||
                    rt.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Owner */}
        {users && users.length > 0 && (
          <div className="min-w-[180px]">
            <label htmlFor="platform-filter-owner" className={labelClass}>
              {t("platform.filters.owner", "Owner")}
            </label>
            <select
              id="platform-filter-owner"
              value={ownerValue}
              onChange={(e) => pickOne("assigned_user_id", e.target.value)}
              className={inputClass}
            >
              <option value="">
                {t("platform.filters.anyOwner", "Anyone")}
              </option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {userName(u)}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Stage */}
        {states && states.length > 0 && (
          <div className="min-w-[170px]">
            <label htmlFor="platform-filter-state" className={labelClass}>
              {t("platform.filters.stage", "Stage")}
            </label>
            <select
              id="platform-filter-state"
              value={stateValue}
              onChange={(e) => pickOne("state_id", e.target.value)}
              className={inputClass}
            >
              <option value="">
                {t("platform.filters.allStages", "All stages")}
              </option>
              {states.map((s) => (
                <option key={s.id} value={s.id}>
                  {localize(s as unknown as Record<string, unknown>, "name") ||
                    s.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Due range */}
        <div className="min-w-[150px]">
          <label htmlFor="platform-filter-due-from" className={labelClass}>
            {t("platform.filters.dueFrom", "Due from")}
          </label>
          <input
            id="platform-filter-due-from"
            type="date"
            value={filters.due_from ?? ""}
            onChange={(e) => patch({ due_from: e.target.value || undefined })}
            className={inputClass}
          />
        </div>
        <div className="min-w-[150px]">
          <label htmlFor="platform-filter-due-to" className={labelClass}>
            {t("platform.filters.dueTo", "Due to")}
          </label>
          <input
            id="platform-filter-due-to"
            type="date"
            value={filters.due_to ?? ""}
            onChange={(e) => patch({ due_to: e.target.value || undefined })}
            className={inputClass}
          />
        </div>

        {/* More */}
        <button
          type="button"
          onClick={() => setShowMore((v) => !v)}
          aria-expanded={showMore}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
        >
          <SlidersHorizontal className="w-4 h-4" />
          {t("platform.filters.more", "More filters")}
          {moreCount > 0 && (
            <span className="ms-0.5 inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1 rounded-full bg-primary/15 text-primary text-[11px] font-semibold">
              {moreCount}
            </span>
          )}
        </button>

        {activeCount > 0 && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          >
            <X className="w-4 h-4" />
            {t("common.clear", "Clear")}
            <span className="opacity-60">({activeCount})</span>
          </button>
        )}
      </div>

      {/* The second row: less-reached-for filters, and the type's own. */}
      {showMore && (
        <div className="flex flex-wrap items-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-700/60">
          {!typeDeclaresPriority && (
            <div className="min-w-[150px]">
              <label htmlFor="platform-filter-priority" className={labelClass}>
                {t("common.priority")}
              </label>
              <select
                id="platform-filter-priority"
                value={priorityValue}
                onChange={(e) => pickOne("priority", e.target.value)}
                className={inputClass}
              >
                <option value="">
                  {t("platform.filters.allPriorities", "All priorities")}
                </option>
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {t(`platform.priority.${p}`, p)}
                  </option>
                ))}
              </select>
            </div>
          )}
          {fieldFilters.map((f) => (
            <FieldFilter
              key={f.id}
              field={f}
              value={fieldValue(f.key)}
              onPick={(v) => pickField(f.key, v)}
            />
          ))}
          {fieldFilters.length === 0 && (
            <p className="text-xs text-slate-500 dark:text-slate-400 self-center">
              {t(
                "platform.filters.noFieldFilters",
                "This register has no list fields to filter by.",
              )}
            </p>
          )}
        </div>
      )}

      {/*
        A backwards range matches nothing. Saying so beats an empty register,
        which reads as "there is nothing here" rather than "you asked for
        nothing".
      */}
      {inverted && (
        <p className="text-xs text-amber-600 dark:text-amber-400">
          {t(
            "platform.filters.dueRangeInverted",
            "The due-from date is after the due-to date, so nothing can match. Swap them to see results.",
          )}
        </p>
      )}
    </div>
  );
};

export default PlatformRecordFilters;
