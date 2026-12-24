import React, { useMemo, useState } from "react";
import { Link, useParams, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Briefcase,
} from "lucide-react";
import {
  useEoRecordTypes,
  useEoRecords,
  useEoMyAssigned,
  useEoStateMap,
  useEoEffectiveFields,
  useEoUserDirectory,
  useEoWorkflowStates,
  useEoMyAssignedDropsBodyFilters,
} from "../../hooks/useEoRecords";
import { usePermissions } from "../../hooks/usePermissions";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import { PlatformRecordFilters } from "../../components/platform/PlatformRecordFilters";
import { PlatformStateBadge } from "../../components/platform/PlatformStateBadge";
import { PlatformFieldValue } from "../../components/platform/PlatformFieldValue";
import {
  platformErrorMessage,
  flattenRecordValues,
  registerColumnFields,
} from "../../lib/platformFields";
import type {
  PlatformRecord,
  PlatformRecordFilter,
} from "../../types/platformRecord";

const PRIORITY_CLASSES: Record<string, string> = {
  urgent:
    "bg-red-500/10 text-red-700 dark:text-red-300 border border-red-500/30",
  high: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30",
  normal:
    "bg-slate-500/10 text-slate-700 dark:text-slate-300 border border-slate-500/30",
};

const EO_CHILD_ONLY_TYPES = new Set([
  "platform_execution_plan",
  "platform_execution_plan_stage",
  "platform_assignment",
  "platform_task",
]);

/**
 * The EO register.
 *
 * One component serves three routes: /platform/records (every type), /platform/my-assigned
 * (the caller's own), and /platform/:typeKey (one type, with that type's own fields
 * as extra columns). Modelled on admin/GoalsPage.tsx — plain <table> in a
 * bordered card, the same three-state ternary, the same filter-driven pager.
 */
export const PlatformRecordsPage: React.FC = () => {
  const { t } = useTranslation();
  const { typeKey } = useParams<{ typeKey: string }>();
  const { pathname } = useLocation();
  const { canEoRecordType } = usePermissions();
  const localize = useLocalizedField();

  const isMyAssigned = pathname.endsWith("/my-assigned");

  const typesQuery = useEoRecordTypes();
  const allTypes = useMemo(
    () => typesQuery.data?.data ?? [],
    [typesQuery.data],
  );
  const selectableTypes = useMemo(
    () => allTypes.filter((rt) => !rt.is_abstract && rt.is_active),
    [allTypes],
  );

  /**
   * The subset the caller may actually read. The catalogue is NOT filtered
   * per caller, so `selectableTypes` lists registers this user holds no
   * platform:<key>:view on — offering them in the type dropdown would invite a
   * filter that can only ever return nothing.
   */
  const viewableTypes = useMemo(
    () => selectableTypes.filter((rt) => canEoRecordType(rt.key, "view")),
    [selectableTypes, canEoRecordType],
  );

  const routeType = useMemo(
    () =>
      typeKey ? selectableTypes.find((rt) => rt.key === typeKey) : undefined,
    [selectableTypes, typeKey],
  );

  /** The catalogue has answered, so `routeType` is now a fact and not a wait. */
  const typesSettled = !typesQuery.isLoading;

  /**
   * A /platform/:typeKey deep link the caller cannot use — because the type is not
   * theirs, or because there is no such concrete type at all.
   *
   * The server does not refuse either: the list route is FILTERED, not gated,
   * so a register the caller holds no platform:<key>:view on comes back empty and
   * the page would answer "No records yet" — a different, and false,
   * statement. Said once here rather than left to the empty state.
   */
  const routeTypeForbidden =
    !!typeKey &&
    !isMyAssigned &&
    typesSettled &&
    (!routeType || !canEoRecordType(routeType.key, "view"));

  const [filters, setFilters] = useState<PlatformRecordFilter>({
    page: 1,
    limit: 10,
    sort_by: "created_at",
    sort_dir: "desc",
  });

  // A /platform/:typeKey route pins record_type_id; the type dropdown is hidden there.
  const effectiveFilters = useMemo<PlatformRecordFilter>(
    () =>
      routeType ? { ...filters, record_type_id: [routeType.id] } : filters,
    [filters, routeType],
  );

  // ONE register query per page view. Both hooks must be CALLED (hooks are
  // not conditional), but only the route's own is enabled: before this, every
  // render of every register fired GET /platform-records AND GET
  // /platform-records/my-assigned and threw one of the two answers away.
  //
  // A /platform/:typeKey route also waits for the catalogue. `record_type_id` is
  // resolved from it, so firing before it lands asked for the WHOLE register
  // and then asked again, pinned — two full queries for one page view, from
  // the opposite end of the same mistake.
  const allQuery = useEoRecords(effectiveFilters, {
    enabled: !isMyAssigned && !routeTypeForbidden && (!typeKey || !!routeType),
  });
  const mineQuery = useEoMyAssigned(effectiveFilters, {
    enabled: isMyAssigned,
  });
  const {
    data,
    isLoading: listLoading,
    error,
  } = isMyAssigned ? mineQuery : allQuery;
  // A disabled query is not "loading", so the catalogue's own wait has to be
  // counted here — otherwise the empty state flashes "No records yet" while
  // the route's record type is still being resolved.
  const isLoading = listLoading || (!!typeKey && !typesSettled);

  const records = data?.data ?? [];
  const total = data?.total_items ?? 0;
  const currentPage = filters.page ?? 1;
  const totalPages = Math.max(1, data?.total_pages ?? 1);

  // Records carry only state_id, so resolve names from every type's workflow.
  const workflowIds = useMemo(
    () =>
      Array.from(
        new Set(
          selectableTypes
            .map((rt) => rt.workflow_id)
            .filter((id): id is string => !!id),
        ),
      ),
    [selectableTypes],
  );
  const stateMap = useEoStateMap(workflowIds);

  const typeById = useMemo(
    () => new Map(allTypes.map((rt) => [rt.id, rt])),
    [allTypes],
  );

  // Extra columns, only on a single-type register where every row shares a shape.
  const { fields: routeTypeFields } = useEoEffectiveFields(routeType?.id);

  /*
   * What the filter bar needs to offer the three filters it cannot invent:
   * the directory for the owner list, and the route type's own workflow for
   * the stage list. Both degrade to nothing rather than to an error — the
   * states endpoint wants `workflows:view`, which EO itself does not imply,
   * and a register whose reader lacks it still filters by everything else.
   */
  const directory = useEoUserDirectory();
  const { data: routeStates } = useEoWorkflowStates(
    routeType?.workflow_id ?? null,
  );

  // Said in the bar when my-assigned had to drop a body-only filter. The hook
  // is CALLED unconditionally — `isMyAssigned && useHook()` would short-circuit
  // the call away and change the hook order between renders.
  const dropsBodyFilters = useEoMyAssignedDropsBodyFilters(effectiveFilters);
  const bodyFiltersDropped = isMyAssigned && dropsBodyFilters;
  const extraColumns = useMemo(
    () => (routeType ? registerColumnFields(routeTypeFields, 2) : []),
    [routeType, routeTypeFields],
  );

  // platform:create AND platform:<key>:create, which is what POST /platform-records asks for.
  // The button only exists on a single-type register, so there is always a
  // key to ask about.
  const canCreate =
    canEoRecordType(routeType?.key, "create") &&
    !EO_CHILD_ONLY_TYPES.has(routeType?.key ?? "");

  const title = routeType
    ? localize(routeType as unknown as Record<string, unknown>, "name") ||
      routeType.name
    : isMyAssigned
      ? t("platform.myAssignedTitle", "My assigned records")
      : t("platform.title", "All records");

  const formatDate = (v?: string | null) =>
    v
      ? new Date(v).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : "-";

  const detailPath = (rec: PlatformRecord) => {
    const rt = typeById.get(rec.record_type_id);
    return `/platform/${rt?.key ?? "records"}/${rec.id}`;
  };

  const navigate = useNavigate();

  // Whole-row activation. The reference <Link> stays the real anchor (URL on
  // hover, middle-click, new tab); the row is the larger target. Clicks that
  // originate inside any interactive child, or that end a text selection, are
  // left alone so neither double-navigation nor un-copyable subjects occur.
  const INTERACTIVE =
    "a,button,input,select,textarea,label,summary,[role=button],[role=link],[role=menuitem],[contenteditable=true]";
  const openRow = (
    e: React.MouseEvent<HTMLTableRowElement>,
    rec: PlatformRecord,
  ) => {
    const target = e.target as HTMLElement;
    if (target.closest(INTERACTIVE)) return;
    if (e.button !== 0) return;
    if (window.getSelection()?.toString()) return;
    if (e.ctrlKey || e.metaKey) {
      window.open(detailPath(rec), "_blank", "noopener");
      return;
    }
    navigate(detailPath(rec));
  };
  const rowKeyDown = (
    e: React.KeyboardEvent<HTMLTableRowElement>,
    rec: PlatformRecord,
  ) => {
    if (e.target !== e.currentTarget || e.key !== "Enter") return;
    e.preventDefault();
    navigate(detailPath(rec));
  };

  const subjectOf = (rec: PlatformRecord) =>
    localize(rec as unknown as Record<string, unknown>, "subject") ||
    rec.subject_en ||
    rec.subject_ar ||
    "-";

  if (routeTypeForbidden) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-900/20 p-6">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            <div>
              <h3 className="text-sm font-medium text-amber-800 dark:text-amber-300">
                {t(
                  "platform.noTypeAccess",
                  "This register is not available to you",
                )}
              </h3>
              <p className="mt-1 text-sm text-amber-700 dark:text-amber-400">
                {t(
                  "platform.noTypeAccessHint",
                  "You hold CRM access, but not to this record type. Ask an administrator to grant it.",
                )}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="rounded-xl border border-red-300 dark:border-red-700/60 bg-red-50 dark:bg-red-900/20 p-6">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
            <div>
              <h3 className="text-sm font-medium text-red-800 dark:text-red-300">
                {t("platform.failedToLoad", "Could not load the register")}
              </h3>
              <p className="mt-1 text-sm text-red-700 dark:text-red-400">
                {platformErrorMessage(
                  error,
                  t("platform.unexpectedError", "An unexpected error occurred"),
                )}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const headerCell =
    "px-6 py-3 ltr:text-left rtl:text-right text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider";

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-[hsl(var(--primary))]/10">
            <Briefcase className="w-5 h-5 text-[hsl(var(--primary))]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                {title}
              </h1>
              {!isLoading && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold tabular-nums bg-[hsl(var(--primary))]/10 text-[hsl(var(--primary))]">
                  {total}
                </span>
              )}
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {t(
                "platform.subtitle",
                "Directives, correspondence and executive records",
              )}
            </p>
          </div>
        </div>
        {canCreate && routeType && (
          <Link
            to={`/platform/${routeType.key}/new`}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg text-sm font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            {t("platform.newRecord", "New record")}
          </Link>
        )}
      </div>

      {/* Filters */}
      <PlatformRecordFilters
        filters={filters}
        onChange={setFilters}
        recordTypes={viewableTypes}
        showTypeFilter={!routeType}
        users={directory.data?.data}
        states={routeStates?.data}
        fields={routeTypeFields}
      />

      {/*
        my-assigned pins its assignee in the ROUTE, which is a GET and cannot
        carry a due range or a field filter. The hook falls back to the pinned
        route rather than widening the question, so the filter is not applied
        — and an unapplied filter that stays lit in the bar is worse than one
        that says so.
      */}
      {bodyFiltersDropped && (
        <p className="text-xs text-amber-600 dark:text-amber-400">
          {t(
            "platform.filters.notAppliedHere",
            "Date and field filters need a signed-in identity and are not applied on this view.",
          )}
        </p>
      )}

      {/* Table card */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          </div>
        ) : records.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Briefcase className="w-10 h-10 text-slate-400 dark:text-slate-500 mb-3" />
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
              {t("platform.empty", "No records yet")}
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-500 mt-1">
              {t(
                "platform.emptyHint",
                "Adjust the filters, or create the first record.",
              )}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800">
                    <th className={headerCell}>
                      {t("platform.table.reference", "Reference")}
                    </th>
                    <th className={headerCell}>
                      {t("platform.table.subject", "Subject")}
                    </th>
                    {!routeType && (
                      <th className={headerCell}>
                        {t("platform.table.type", "Type")}
                      </th>
                    )}
                    <th className={headerCell}>
                      {t("platform.table.state", "State")}
                    </th>
                    <th className={headerCell}>
                      {t("platform.table.priority", "Priority")}
                    </th>
                    <th className={headerCell}>
                      {t("platform.table.dueDate", "Due date")}
                    </th>
                    {extraColumns.map((f) => (
                      <th key={f.key} className={headerCell}>
                        {localize(
                          f as unknown as Record<string, unknown>,
                          "label",
                        ) || f.key}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {records.map((rec) => {
                    const rt = typeById.get(rec.record_type_id);
                    // The extra columns read from the FLATTENED field space,
                    // not from `rec.values`. The 17 fields every type inherits
                    // from platform_base are real COLUMNS on the record
                    // (json:"sensitivity", json:"source", …) and are not keys
                    // in the jsonb bag, and because ancestor fields sort first
                    // those two are the first two extra columns on EVERY type
                    // — so reading `values` alone made every register's extra
                    // columns blank on every row. flattenRecordValues is the
                    // same merge the detail page and the edit form use
                    // (services.platformFlattenStored).
                    const flat = flattenRecordValues(rec);
                    return (
                      <tr
                        key={rec.id}
                        tabIndex={0}
                        onClick={(e) => openRow(e, rec)}
                        onKeyDown={(e) => rowKeyDown(e, rec)}
                        className="cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring border-b border-slate-100 dark:border-slate-700/30 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                      >
                        <td className="px-6 py-4">
                          <Link
                            to={detailPath(rec)}
                            tabIndex={-1}
                            className="text-sm font-semibold text-primary hover:underline tabular-nums"
                          >
                            {rec.reference || rec.id.slice(0, 8)}
                          </Link>
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-sm text-slate-900 dark:text-white">
                            {subjectOf(rec)}
                          </span>
                        </td>
                        {!routeType && (
                          <td className="px-6 py-4">
                            <span className="text-sm text-slate-700 dark:text-slate-300">
                              {rt
                                ? localize(
                                    rt as unknown as Record<string, unknown>,
                                    "name",
                                  ) || rt.name
                                : "-"}
                            </span>
                          </td>
                        )}
                        <td className="px-6 py-4">
                          <PlatformStateBadge
                            state={
                              rec.state_id
                                ? stateMap.get(rec.state_id)
                                : undefined
                            }
                          />
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                              PRIORITY_CLASSES[rec.priority] ??
                              PRIORITY_CLASSES.normal
                            }`}
                          >
                            {t(
                              `platform.priority.${rec.priority}`,
                              rec.priority || "-",
                            )}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-sm text-slate-700 dark:text-slate-300">
                            {formatDate(rec.due_date)}
                          </span>
                        </td>
                        {extraColumns.map((f) => (
                          <td key={f.key} className="px-6 py-4">
                            <PlatformFieldValue
                              field={f}
                              value={flat[f.key]}
                              compact
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-700/60 flex items-center justify-between">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {t("platform.pageOf", {
                  current: currentPage,
                  total: totalPages,
                  defaultValue: `Page ${currentPage} of ${totalPages}`,
                })}
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() =>
                    setFilters((prev) => ({
                      ...prev,
                      page: Math.max(1, (prev.page ?? 1) - 1),
                    }))
                  }
                  disabled={currentPage <= 1}
                  className="inline-flex items-center gap-1 px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="w-4 h-4 rtl:-rotate-180" />
                  {t("common.previous")}
                </button>
                <button
                  onClick={() =>
                    setFilters((prev) => ({
                      ...prev,
                      page: Math.min(totalPages, (prev.page ?? 1) + 1),
                    }))
                  }
                  disabled={currentPage >= totalPages}
                  className="inline-flex items-center gap-1 px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {t("common.next")}
                  <ChevronRight className="w-4 h-4 rtl:-rotate-180" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default PlatformRecordsPage;
