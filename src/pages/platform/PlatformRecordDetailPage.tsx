import React, { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  AlertCircle,
  Archive,
  GitBranch,
  Paperclip,
  Pencil,
} from "lucide-react";
import {
  useEoRecord,
  useEoRecordTypes,
  useEoEffectiveFields,
  useEoTransitions,
  useEoStateMap,
} from "../../hooks/useEoRecords";
import { useEoHistory } from "../../hooks/useEoHistory";
import { usePermissions } from "../../hooks/usePermissions";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import { PlatformFieldValue } from "../../components/platform/PlatformFieldValue";
import { PlatformStateBadge } from "../../components/platform/PlatformStateBadge";
import { PlatformRecordFacts } from "../../components/platform/PlatformRecordFacts";
import { PlatformRecordHistory } from "../../components/platform/PlatformRecordHistory";
import { PlatformExecutionTracker } from "../../components/platform/PlatformExecutionTracker";
import { PlatformTransitionModal } from "../../components/platform/PlatformTransitionModal";
import { PlatformChildTypePanel } from "../../components/platform/PlatformChildTypePanel";
import { PlatformChildTabButton } from "../../components/platform/PlatformChildTabButton";
import { useEoLinkTypes } from "../../hooks/useEoTypes";
import { platformChildLinkOptions } from "../../lib/platformLinks";
import { PlatformParentLink } from "../../components/platform/PlatformParentLink";
import { PlatformRecordAttachments } from "../../components/platform/PlatformRecordAttachments";
import { useEoRecordTracker } from "../../hooks/useEoTracker";
import type {
  PlatformTrackerCommitment,
  PlatformTrackerStatus,
} from "../../types/platformTracker";
import { PlatformRecordHierarchy } from "../../components/platform/PlatformRecordHierarchy";
import {
  platformAttachmentCount,
  flattenRecordValues,
} from "../../lib/platformFields";
import { platformIsBlocked } from "../../lib/platformBlocking";

type TabKey =
  | "details"
  | "attachments"
  | "hierarchy"
  | "history"
  | "tracker"
  // One tab per child type this record can take: `child:<record type id>`.
  | `child:${string}`;

export const PlatformRecordDetailPage: React.FC = () => {
  const { t } = useTranslation();
  const { typeKey, id } = useParams<{ typeKey: string; id: string }>();
  const { canEoRecordType } = usePermissions();
  const localize = useLocalizedField();

  const [tab, setTab] = useState<TabKey>("details");
  const [showTransitions, setShowTransitions] = useState(false);
  const [historyPage, setHistoryPage] = useState(1);

  /** A page number belongs to the record it was chosen on; reset on change. */
  const [pagedRecordId, setPagedRecordId] = useState(id);
  if (pagedRecordId !== id) {
    setPagedRecordId(id);
    setHistoryPage(1);
  }

  const recordQuery = useEoRecord(id ?? "");
  const record = recordQuery.data?.data;

  const typesQuery = useEoRecordTypes();
  const allTypes = useMemo(
    () => typesQuery.data?.data ?? [],
    [typesQuery.data],
  );
  const typeById = useMemo(
    () => new Map(allTypes.map((rt) => [rt.id, rt])),
    [allTypes],
  );
  const recordType = record ? typeById.get(record.record_type_id) : undefined;

  const { fields } = useEoEffectiveFields(record?.record_type_id);
  const transitionsQuery = useEoTransitions(id ?? "");
  const linkTypesQuery = useEoLinkTypes();

  /**
   * Every child type this record may take (and the user may create) gets its
   * own tab, instead of one mixed "Children" tab.
   */
  const childTabs = useMemo(
    () =>
      record
        ? platformChildLinkOptions(
            linkTypesQuery.data?.data,
            record.record_type_id,
          )
            .map((o) => ({ ...o, childType: typeById.get(o.childTypeId) }))
            .filter(
              (
                o,
              ): o is typeof o & {
                childType: NonNullable<typeof o.childType>;
              } => !!o.childType && !o.childType.is_abstract,
            )
        : [],
    [linkTypesQuery.data, record, typeById],
  );
  const activeChild = tab.startsWith("child:")
    ? childTabs.find((c) => `child:${c.childType.id}` === tab)
    : undefined;
  // A tab the new record does not have falls back to Details.
  if (
    tab.startsWith("child:") &&
    !activeChild &&
    linkTypesQuery.isSuccess &&
    !typesQuery.isLoading
  ) {
    setTab("details");
  }
  // Read whether or not the tab is open, the way the children read is: the
  // tab's badge is the server's `total_items`, and a count nothing has
  // fetched is a count the page cannot substantiate.
  const historyQuery = useEoHistory(id ?? "", historyPage);
  // Tracker query is lazy: only the record id when the tracker tab is open.
  // `useEoRecordTracker` already passes enabled: !!recordId, so undefined on
  // the other tabs keeps it idle.
  const trackerRecordId = tab === "tracker" ? id : undefined;
  const trackerQuery = useEoRecordTracker(trackerRecordId);

  const workflowIds = useMemo(
    () =>
      Array.from(
        new Set(
          allTypes.map((rt) => rt.workflow_id).filter((w): w is string => !!w),
        ),
      ),
    [allTypes],
  );
  const stateMap = useEoStateMap(workflowIds);

  // Memoised because `?? []` is a fresh array every render, which would make
  // every derived memo below it recompute on each one.
  const transitions = useMemo(
    () => transitionsQuery.data?.data ?? [],
    [transitionsQuery.data],
  );

  /**
   * How many of the offered steps can actually be run, and whether this
   * record offers none at all.
   *
   * THE BADGE COUNTS THE RUNNABLE ONES. It used to count every offered step,
   * so a record with one step that an open child blocks advertised "1" on a
   * button that led to a move the server would refuse.
   *
   * `noMoves` is gated on the query having SUCCEEDED, not on the array being
   * empty: an in-flight read also has no transitions, and telling an officer
   * "no step is available" while the answer is still on the wire is the same
   * class of lie in the other direction.
   */
  const runnableCount = useMemo(
    () => transitions.filter((tr) => !platformIsBlocked(tr)).length,
    [transitions],
  );
  const noMoves = transitionsQuery.isSuccess && transitions.length === 0;

  /**
   * The history badge, on the same terms as the children badge: the server's
   * own total, omitted rather than guessed when the read has not produced one
   * — which is also what keeps a FAILED read from advertising "0 entries", a
   * number that would say "nothing has happened" in the one case where the
   * page does not know.
   */
  const historyTotal = historyQuery.data?.total_items;

  // One field space across the columns and the `values` bag.
  const values = useMemo(
    () => (record ? flattenRecordValues(record) : {}),
    [record],
  );

  // Counted from the saved ids, so the badge needs no file read.
  const attachmentCount = useMemo(
    () => platformAttachmentCount(fields, values),
    [fields, values],
  );

  /**
   * Fields worth printing: everything with a definition, minus the keys the
   * header already shows (reference, state) and the two structural ids that
   * would otherwise render as raw UUIDs.
   */
  const displayFields = useMemo(
    () =>
      fields.filter(
        (f) =>
          ![
            "reference",
            "state_id",
            "record_type_id",
            "parent_record_id",
          ].includes(f.key) &&
          !(
            f.key === "plan_required" &&
            "record_kind" in values &&
            values.record_kind !== "decision"
          ),
      ),
    [fields, values],
  );

  // PUT /platform-records/:id asks for platform:update AND platform:<key>:update.
  const archived = record?.archived === true;
  const canUpdate = canEoRecordType(recordType?.key, "update") && !archived;
  // POST /platform-records/:id/transition asks for platform:transition AND the type's
  // UPDATE code — a transition is a write. There is no platform:<key>:transition.
  const canTransition =
    canEoRecordType(recordType?.key, "transition") && !archived;

  const registerPath = typeKey ? `/platform/${typeKey}` : "/platform/records";

  if (recordQuery.isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (recordQuery.error || !record) {
    return (
      <div className="rounded-xl border border-red-300 dark:border-red-700/60 bg-red-50 dark:bg-red-900/20 p-6">
        <div className="flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
          <div>
            <h3 className="text-sm font-medium text-red-800 dark:text-red-300">
              {t("platform.detail.notFound", "Record not found")}
            </h3>
            <p className="mt-1 text-sm text-red-700 dark:text-red-400">
              {t(
                "platform.detail.notFoundHint",
                "It may have been removed, or you may not be allowed to see it.",
              )}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const subject =
    localize(record as unknown as Record<string, unknown>, "subject") ||
    record.subject_en ||
    record.subject_ar ||
    record.reference;

  const tabClass = (key: TabKey) =>
    `px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
      tab === key
        ? "border-primary text-primary"
        : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
    }`;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm">
        <Link
          to={registerPath}
          className="inline-flex items-center gap-1.5 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 rtl:-rotate-180" />
          {recordType
            ? localize(
                recordType as unknown as Record<string, unknown>,
                "name",
              ) || recordType.name
            : t("platform.title", "All records")}
        </Link>
      </div>

      {/* Header */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-3 mb-2">
              <h1 className="text-xl font-bold text-slate-900 dark:text-white truncate">
                {subject}
              </h1>
              <PlatformStateBadge
                state={
                  record.state_id ? stateMap.get(record.state_id) : undefined
                }
              />
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 tabular-nums">
              {record.reference}
            </p>
          </div>

          <div className="flex flex-col items-stretch sm:items-end gap-1.5 flex-shrink-0">
            <div className="flex items-center gap-2">
              {/*
                THE MOVE CONTROL TELLS THE TRUTH BEFORE IT IS PRESSED.

                A record with no step at all out of its current state — 23 of
                the 48 in the pilot register — used to carry the same primary
                call to action as every other record, which opened a modal
                that said "nothing". So when the read has come back empty the
                control is muted and marked unavailable, and the reason sits
                beside it as ordinary text.

                IT IS `aria-disabled`, NOT `disabled`. A disabled button is
                removed from the tab order, so a keyboard or screen-reader
                user could never reach it to be told why — the officer most in
                need of the explanation would be the one who could not get it.
                This one stays focusable, announces itself as unavailable, and
                is described by the sentence below it. Nothing opens, because
                there is no handler to open it.
              */}
              {canTransition &&
                (noMoves ? (
                  <button
                    type="button"
                    aria-disabled="true"
                    aria-describedby="platform-no-moves-reason"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-slate-500 dark:border-slate-500 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-not-allowed"
                  >
                    <GitBranch className="w-4 h-4" aria-hidden="true" />
                    {t("platform.detail.move", "Move")}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowTransitions(true)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      runnableCount > 0
                        ? "bg-primary hover:bg-primary/90 text-primary-foreground"
                        : "border border-slate-500 dark:border-slate-500 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
                    }`}
                  >
                    <GitBranch className="w-4 h-4" aria-hidden="true" />
                    {t("platform.detail.move", "Move")}
                    {runnableCount > 0 && (
                      <span className="ms-1 inline-flex items-center px-1.5 rounded-full bg-white/20 text-xs tabular-nums">
                        {runnableCount}
                      </span>
                    )}
                  </button>
                ))}
              {canUpdate && typeKey && (
                <Link
                  to={`/platform/${typeKey}/${record.id}/edit`}
                  className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg text-sm font-medium transition-colors"
                >
                  <Pencil className="w-4 h-4" />
                  {t("common.edit")}
                </Link>
              )}
            </div>
            {canTransition && noMoves && (
              <p
                id="platform-no-moves-reason"
                className="text-xs text-slate-700 dark:text-slate-300 sm:text-end"
              >
                {t(
                  "platform.detail.noMoves",
                  "No step is available from this state.",
                )}
              </p>
            )}
          </div>
        </div>
        <PlatformRecordFacts
          record={record}
          state={record.state_id ? stateMap.get(record.state_id) : undefined}
          stateMap={stateMap}
          typeById={typeById}
        />
      </div>

      {archived && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-900/20 p-4">
          <div className="flex items-center gap-3">
            <Archive className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <h3 className="text-sm font-medium text-amber-800 dark:text-amber-300">
                {t("platform.detail.archivedTitle")}
              </h3>
              <p className="mt-0.5 text-sm text-amber-700 dark:text-amber-400">
                {t("platform.detail.archivedHint")}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 overflow-hidden">
        <div className="flex border-b border-slate-200 dark:border-slate-700/60 px-3">
          <button
            onClick={() => setTab("details")}
            className={tabClass("details")}
          >
            {t("platform.detail.tabs.details", "Details")}
          </button>
          <button
            onClick={() => setTab("attachments")}
            className={`${tabClass("attachments")} inline-flex items-center gap-1.5`}
          >
            <Paperclip className="w-4 h-4" aria-hidden="true" />
            {t("platform.detail.tabs.attachments", "Attachments")}
            {attachmentCount > 0 && (
              <span className="ms-0.5 inline-flex items-center px-1.5 rounded-full bg-slate-500/10 text-xs tabular-nums">
                {attachmentCount}
              </span>
            )}
          </button>
          {childTabs.length > 0 && (
            <div
              className="flex items-stretch mx-2 my-1.5 rounded-lg bg-[hsl(var(--sidebar-background))]/5 dark:bg-[hsl(var(--sidebar-background))]/40 ring-1 ring-[hsl(var(--sidebar-background))]/15 dark:ring-white/10"
              role="group"
              aria-label={t("platform.detail.tabs.childGroup", "Child records")}
            >
              {childTabs.map((c) => (
                <PlatformChildTabButton
                  key={c.childType.id}
                  recordId={record.id}
                  childType={c.childType}
                  active={tab === `child:${c.childType.id}`}
                  onClick={() => setTab(`child:${c.childType.id}`)}
                />
              ))}
            </div>
          )}
          <button
            onClick={() => setTab("hierarchy")}
            className={tabClass("hierarchy")}
          >
            {t("platform.detail.tabs.hierarchy", "Hierarchy")}
          </button>
          <button
            onClick={() => setTab("history")}
            className={tabClass("history")}
          >
            {t("platform.detail.tabs.history", "History")}
            {typeof historyTotal === "number" && historyTotal > 0 && (
              <span className="ms-2 inline-flex items-center px-1.5 rounded-full bg-slate-500/10 text-xs tabular-nums">
                {historyTotal}
              </span>
            )}
          </button>
          <button
            onClick={() => setTab("tracker")}
            className={tabClass("tracker")}
          >
            {t("platform.detail.tabs.tracker", "Follow-ups")}
          </button>
        </div>

        {tab === "tracker" ? (
          <div className="p-6">
            {(() => {
              const tr = trackerQuery.data?.data;
              const withStatus = (
                item: PlatformTrackerCommitment,
              ): PlatformTrackerCommitment => {
                const st = item.state_id
                  ? stateMap.get(item.state_id)
                  : undefined;
                const status: PlatformTrackerStatus =
                  item.closed_at || st?.state_type === "terminal"
                    ? "done"
                    : item.overdue
                      ? "overdue"
                      : !st || st.state_type === "initial"
                        ? "not_started"
                        : "in_progress";
                return {
                  ...item,
                  status: item.status ?? status,
                  tasks: item.tasks?.map(withStatus),
                };
              };
              const rows = (
                tr
                  ? [
                      ...(tr.stages ?? []).flatMap((s) => s.assignments ?? []),
                      ...(tr.assignments_without_stage ?? []),
                      ...(tr.direct_tasks ?? []),
                    ]
                  : []
              ).map((item) => withStatus(item as PlatformTrackerCommitment));
              return (
                <PlatformExecutionTracker
                  rows={rows}
                  isLoading={trackerQuery.isLoading}
                  error={trackerQuery.error}
                  hideOrigin
                />
              );
            })()}
          </div>
        ) : tab === "history" ? (
          <div className="p-6">
            <PlatformRecordHistory
              query={historyQuery}
              page={historyPage}
              onPageChange={setHistoryPage}
              fields={fields}
            />
          </div>
        ) : tab === "attachments" ? (
          <div className="p-6">
            <PlatformRecordAttachments
              record={record}
              fields={fields}
              values={values}
              canUpdate={canUpdate}
            />
          </div>
        ) : tab === "hierarchy" ? (
          <div className="p-6">
            <PlatformRecordHierarchy recordId={record.id} stateMap={stateMap} />
          </div>
        ) : tab === "details" ? (
          <div className="p-6">
            <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5">
              {/*
                First in the grid, because where a record sits in the hierarchy
                frames everything under it. Absent entirely on a root record —
                an empty "Parent: none" row is noise on the three types that
                can never have one.
              */}
              {record?.parent_record_id && (
                <PlatformParentLink parentId={record.parent_record_id} />
              )}
              {displayFields.map((field) => (
                <div
                  key={field.key}
                  className={
                    field.kind === "long_text" ? "md:col-span-2" : undefined
                  }
                >
                  <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    {localize(
                      field as unknown as Record<string, unknown>,
                      "label",
                    ) || field.key}
                  </dt>
                  <dd>
                    <PlatformFieldValue
                      field={field}
                      value={values[field.key]}
                      recordId={record.id}
                    />
                  </dd>
                </div>
              ))}
              {displayFields.length === 0 && (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {t(
                    "platform.detail.noFields",
                    "This type defines no fields.",
                  )}
                </p>
              )}
            </dl>
          </div>
        ) : activeChild ? (
          <PlatformChildTypePanel
            key={`${record.id}:${activeChild.childType.id}`}
            recordId={record.id}
            childType={activeChild.childType}
            linkType={activeChild.linkType}
            blocksParentClosure={activeChild.blocksParentClosure}
            canCreate={
              canEoRecordType(activeChild.childType.key, "create") && !archived
            }
            canTransition={
              canEoRecordType(activeChild.childType.key, "transition") &&
              !archived
            }
            typeById={typeById}
            stateMap={stateMap}
          />
        ) : null}
      </div>

      {canTransition && (
        <PlatformTransitionModal
          recordId={record.id}
          recordName={`${record.reference} — ${subject}`}
          transitions={transitions}
          transitionsQuery={transitionsQuery}
          fields={fields}
          editPath={
            canUpdate && typeKey
              ? `/platform/${typeKey}/${record.id}/edit`
              : undefined
          }
          isOpen={showTransitions}
          onClose={() => setShowTransitions(false)}
        />
      )}
    </div>
  );
};

export default PlatformRecordDetailPage;
