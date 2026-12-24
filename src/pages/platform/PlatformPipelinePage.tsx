import { useCallback, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertCircle, Loader2, MoveRight } from "lucide-react";
import { reportApi } from "@/api/admin";
import {
  useEoEffectiveFields,
  useEoRecords,
  useEoRecordTypes,
  useEoTransitions,
  useEoUserDirectory,
  useEoWorkflowStates,
} from "@/hooks/useEoRecords";
import { usePermissions } from "@/hooks/usePermissions";
import { platformTransitionBlock } from "@/lib/platformBlocking";
import { platformAggregateFilters } from "@/lib/platformFilterQuery";
import { PlatformRecordFilters } from "@/components/platform/PlatformRecordFilters";
import { PlatformTransitionModal } from "@/components/platform/PlatformTransitionModal";
import { cn } from "@/lib/utils";
import type {
  PlatformRecord,
  PlatformRecordFilter,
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
 *
 * MOVING A CARD IS A WORKFLOW STEP, NOT A FIELD EDIT. A stage belongs to the
 * workflow engine: which steps lead out of it, who may run them, what each
 * one requires, what it closes. So a drop does not write the stage — it finds
 * the step that leads to the stage the card was dropped on, and opens it in
 * the same modal the record page uses. Most steps in a real CRM workflow ask
 * for something (a close reason, an amount, an approval note): a drop that
 * posted silently would be refused by the server for seven of the nine steps
 * this deployment's opportunity workflow declares, and the refusal would
 * arrive as a toast about fields the board never showed.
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

// The drag carries the record id under a type of our own, so a drop can tell
// a card from anything else the browser lets a user drag onto the page.
const CARD_DRAG_TYPE = "application/x-platform-record-id";

// How near the edge of the board a drag has to come before it scrolls, and by
// how much. Native drag-and-drop scrolls nothing by itself, and a pipeline is
// wider than a laptop screen: without this the far stages cannot be reached.
const SCROLL_EDGE_PX = 96;
const SCROLL_STEP_PX = 24;

interface Column {
  id: string;
  name: string;
  color?: string;
  count: number;
  value: number | null;
  records: PlatformRecord[];
}

interface Dragged {
  id: string;
  stateId: string;
}

function formatValue(value: number, locale: string) {
  return new Intl.NumberFormat(locale === "ar" ? "ar-SA" : "en-US", {
    maximumFractionDigits: 0,
  }).format(value);
}

function recordName(record: PlatformRecord, isArabic: boolean) {
  return (
    (isArabic ? record.subject_ar : record.subject_en) ||
    record.subject_ar ||
    record.reference
  );
}

export default function PlatformPipelinePage() {
  const { typeKey = "" } = useParams<{ typeKey: string }>();
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language === "ar";
  const { canEoRecordType } = usePermissions();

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

  /*
   * THE SAME FILTER NARROWS BOTH HALVES OF THE BOARD. The cards come from the
   * record list and the column totals from the aggregate, and they are two
   * different endpoints asked two different ways — so the filter is held once,
   * here, and translated for each. Narrowing only the cards would leave a
   * column reading 2.4M above four cards worth 300K.
   *
   * No stage filter is offered: the columns ARE the stages, and filtering to
   * one would reduce the board to a list the register already draws better.
   */
  const [filters, setFilters] = useState<PlatformRecordFilter>({});

  const { data: records, isLoading: recordsLoading } = useEoRecords(
    {
      ...filters,
      record_type_id: recordType ? [recordType.id] : [],
      limit: 100,
      sort_by: "updated_at",
      sort_dir: "desc",
    },
    { enabled: !!recordType },
  );

  const directory = useEoUserDirectory();

  // POST /platform-records/:id/transition asks for platform:transition AND
  // the type's update code. A card nobody may move is not draggable: a drag
  // that can only ever end in a refusal is worse than no drag at all.
  const canMove = canEoRecordType(typeKey, "transition");

  const [dragged, setDragged] = useState<Dragged | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [move, setMove] = useState<{
    id: string;
    name: string;
    transitionId: string | null;
  } | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  // A drag ends in a click on some browsers, and the card is a link. Without
  // this the record page opens the moment a card is dropped.
  const draggedRecently = useRef(false);
  // The timer that dims the card once the drag image has been taken. Held so
  // a drag abandoned in that same tick cannot dim a card nobody is holding.
  const dimTimer = useRef<number | null>(null);

  // ONE transitions query, for whichever card is in hand or in the modal —
  // not one per card, which would be a hook inside a loop and a request per
  // row. It is fetched on pick-up, so the legal stages can be shown before
  // the user lets go.
  const activeId = dragged?.id ?? move?.id ?? "";
  const transitionsQuery = useEoTransitions(activeId);
  const transitions = useMemo(
    () => transitionsQuery.data?.data ?? [],
    [transitionsQuery.data],
  );
  // The server offers a blocked step WITH its reason, so the record page can
  // explain it. A board cannot explain anything mid-drag, so a stage only a
  // blocked step reaches is not shown as a target.
  const runnable = useMemo(
    () => transitions.filter((tr) => platformTransitionBlock(tr) === null),
    [transitions],
  );
  const reachable = useMemo(
    () => new Set(runnable.map((tr) => tr.to_state_id).filter(Boolean)),
    [runnable],
  );

  const { fields } = useEoEffectiveFields(recordType?.id);

  /*
   * Which value field this type actually carries. The aggregate refuses a sum
   * over a field the type does not have, and a board of bare counts is better
   * than an error — so the question is asked of the type's DECLARED fields.
   *
   * It used to be asked of the loaded records instead, by looking for a row
   * that had the field filled in. That reads the same on an unfiltered board
   * and wrongly the moment one is filtered: narrowing to an owner whose first
   * hundred deals happen to carry no amount would silently turn every column
   * from money into a count, mid-session, with no way to tell why.
   */
  const metricField = useMemo(
    () => VALUE_FIELDS.find((key) => fields.some((f) => f.key === key)),
    [fields],
  );

  const aggregateFilters = useMemo(
    () => platformAggregateFilters(filters),
    [filters],
  );

  const {
    data: totals,
    isLoading: totalsLoading,
    error: totalsError,
  } = useQuery({
    queryKey: [
      "reports",
      "aggregate",
      typeKey,
      metricField ?? "count",
      aggregateFilters,
    ],
    queryFn: () =>
      reportApi.aggregate({
        data_source: typeKey,
        group_by: "state_id",
        metric: metricField ? "sum" : "count",
        metric_field: metricField,
        filters: aggregateFilters,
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

  // Dragging needs the workflow's states. On the fallback board above, a
  // column's id is whatever the aggregate grouped by — a stage NAME when the
  // report could not resolve the id — and a drop handler reading that as a
  // state id would aim at nothing. That board is also missing every empty
  // stage, so half the places to drop a card are not on it.
  const columnsAreStates = (statesResponse?.data ?? []).length > 0;
  const dragEnabled = canMove && columnsAreStates;

  const grandTotal = useMemo(
    () => columns.reduce((sum, column) => sum + (column.value ?? 0), 0),
    [columns],
  );
  const grandCount = useMemo(
    () => columns.reduce((sum, column) => sum + column.count, 0),
    [columns],
  );

  /** Scrolls the board when a drag comes near either edge. */
  const autoScroll = useCallback((clientX: number) => {
    const board = boardRef.current;
    if (!board) return;
    const box = board.getBoundingClientRect();
    // scrollLeft moves the content the same way in both directions in the
    // engines this app supports; what RTL flips is which edge is the start,
    // and "towards the edge the pointer is near" needs neither.
    if (clientX < box.left + SCROLL_EDGE_PX) {
      board.scrollLeft -= SCROLL_STEP_PX;
    } else if (clientX > box.right - SCROLL_EDGE_PX) {
      board.scrollLeft += SCROLL_STEP_PX;
    }
  }, []);

  const openMove = useCallback(
    (record: PlatformRecord, transitionId: string | null) => {
      setMove({
        id: record.id,
        name: `${record.reference} — ${recordName(record, isArabic)}`,
        transitionId,
      });
    },
    [isArabic],
  );

  const handleDrop = useCallback(
    (column: Column) => {
      const card = dragged;
      setOver(null);
      setDragged(null);
      if (!card) return;
      // Dropped where it already was. Nothing was asked for, so nothing is
      // said: no workflow has a step from a stage to itself, so the lookup
      // below would otherwise answer a harmless gesture with a complaint.
      if (column.id === card.stateId) return;

      const record = (records?.data ?? []).find((r) => r.id === card.id);
      if (!record) return;

      if (transitionsQuery.isLoading) {
        toast.message(
          t("platform.pipeline.stepsLoading", {
            defaultValue:
              "Still reading which steps are available. Try that again.",
          }),
        );
        return;
      }
      if (transitionsQuery.isError) {
        toast.error(
          t("platform.pipeline.stepsFailed", {
            defaultValue:
              "The steps available from this stage could not be read.",
          }),
        );
        return;
      }

      const matches = runnable.filter((tr) => tr.to_state_id === column.id);
      if (matches.length === 0) {
        toast.error(
          t("platform.pipeline.noStep", {
            stage: column.name,
            defaultValue: "No step leads from here to {{stage}}.",
          }),
        );
        return;
      }
      // Two steps can lead to the same stage — an approval and a short cut,
      // say. The board must not choose between them on the user's behalf, so
      // the modal opens on its own list with none chosen.
      openMove(record, matches.length === 1 ? matches[0].id : null);
    },
    [dragged, records, runnable, transitionsQuery, openMove, t],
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
            {dragEnabled && (
              <>
                {" · "}
                {t("platform.pipeline.dragHint", {
                  defaultValue: "Drag a card onto a stage to move it",
                })}
              </>
            )}
          </p>
        </div>
        {metricField && (
          <div className="text-end">
            <p className="text-xs uppercase tracking-wide text-[hsl(var(--muted-foreground))]">
              {t("platform.pipeline.total", { defaultValue: "Total" })}
            </p>
            <p className="text-2xl font-semibold text-[hsl(var(--primary))]">
              {formatValue(grandTotal, i18n.language)}
            </p>
          </div>
        )}
      </div>

      {/*
        The same filter narrows the cards and the column totals. No stage
        filter: the columns are the stages. No search box: see showSearch.
      */}
      <PlatformRecordFilters
        filters={filters}
        onChange={setFilters}
        recordTypes={[]}
        showTypeFilter={false}
        showSearch={false}
        users={directory.data?.data}
        fields={fields}
      />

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
        <div
          ref={boardRef}
          // The board scrolls, so the board watches the pointer — not each
          // column. A column's dragover bubbles here, and the strips between
          // columns and the space past the last one are the board's alone.
          onDragOver={(e) => {
            if (dragged) autoScroll(e.clientX);
          }}
          className="flex gap-4 overflow-x-auto pb-4"
        >
          {columns.map((column) => {
            const isSource = dragged?.stateId === column.id;
            // Marked as a target only once the steps are known. While they
            // are on the wire no stage claims to be one, and none claims not
            // to be: the board does not guess at the workflow.
            const isTarget =
              !!dragged &&
              !isSource &&
              transitionsQuery.isSuccess &&
              reachable.has(column.id);
            // The mirror of isTarget: the steps ARE known, and none of them
            // ends here. The stage says so while the card is still in hand,
            // rather than letting the drop be answered with a complaint.
            const isRefused =
              !!dragged &&
              !isSource &&
              transitionsQuery.isSuccess &&
              !reachable.has(column.id);
            return (
              <section
                key={column.id}
                onDragOver={(e) => {
                  if (!dragged) return;
                  // preventDefault even where the drop is refused: browsers
                  // that honour dropEffect "none" never fire drop, and the
                  // rest reach handleDrop, which says why in a word.
                  e.preventDefault();
                  e.dataTransfer.dropEffect =
                    isSource || isRefused ? "none" : "move";
                  setOver(column.id);
                }}
                onDragLeave={() =>
                  setOver((cur) => (cur === column.id ? null : cur))
                }
                onDrop={(e) => {
                  e.preventDefault();
                  handleDrop(column);
                }}
                className={cn(
                  "flex w-72 shrink-0 flex-col rounded-xl border bg-[hsl(var(--muted)/0.35)] transition-colors",
                  over === column.id && !isSource && !isRefused
                    ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.06)]"
                    : "border-[hsl(var(--border))]",
                  over === column.id &&
                    isRefused &&
                    "bg-[hsl(var(--muted)/0.7)]",
                  isTarget &&
                    over !== column.id &&
                    "border-dashed border-[hsl(var(--primary)/0.5)]",
                )}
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

                {/* A minimum height, so an empty stage is somewhere a card
                    can actually be dropped rather than a two-line sliver. */}
                <ul className="flex min-h-24 flex-col gap-2 p-2">
                  {over === column.id && isRefused && (
                    <li className="rounded-lg border border-dashed border-[hsl(var(--border))] p-3 text-center text-xs text-[hsl(var(--muted-foreground))]">
                      {t("platform.pipeline.noStep", {
                        defaultValue: "No step leads from here to {{stage}}.",
                        stage: column.name,
                      })}
                    </li>
                  )}
                  {column.records.slice(0, CARDS_PER_COLUMN).map((record) => (
                    <li
                      key={record.id}
                      draggable={dragEnabled}
                      onDragStart={(e) => {
                        if (!dragEnabled) return;
                        draggedRecently.current = true;
                        e.dataTransfer.setData(CARD_DRAG_TYPE, record.id);
                        e.dataTransfer.setData("text/plain", record.reference);
                        e.dataTransfer.effectAllowed = "move";
                        const held = {
                          id: record.id,
                          stateId: record.state_id ?? "",
                        };
                        // The browser photographs the card for the drag image
                        // as this handler returns. Fading it now would fade
                        // the thing under the pointer too, so the card dims
                        // on the next tick, once the picture has been taken.
                        dimTimer.current = window.setTimeout(
                          () => setDragged(held),
                          0,
                        );
                      }}
                      onDragEnd={() => {
                        if (dimTimer.current !== null) {
                          window.clearTimeout(dimTimer.current);
                          dimTimer.current = null;
                        }
                        setDragged(null);
                        setOver(null);
                        window.setTimeout(() => {
                          draggedRecently.current = false;
                        }, 0);
                      }}
                      className={cn(
                        "rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--card))]",
                        "transition-colors hover:border-[hsl(var(--primary)/0.6)]",
                        dragEnabled && "cursor-grab active:cursor-grabbing",
                        dragged?.id === record.id && "opacity-50",
                      )}
                    >
                      <Link
                        to={`/platform/${typeKey}/${record.id}`}
                        // The anchor's own drag would carry a URL rather than
                        // the card, and would fight the row's.
                        draggable={false}
                        onClick={(e) => {
                          if (draggedRecently.current) e.preventDefault();
                        }}
                        className="block p-3"
                      >
                        <p className="truncate text-sm font-medium text-[hsl(var(--foreground))]">
                          {recordName(record, isArabic)}
                        </p>
                        <p className="mt-1 text-xs text-[hsl(var(--muted-foreground))]">
                          {record.reference}
                        </p>
                        {metricField &&
                          record.values?.[metricField] != null && (
                            <p className="mt-1 text-sm font-semibold text-[hsl(var(--primary))]">
                              {formatValue(
                                Number(record.values[metricField]),
                                i18n.language,
                              )}
                            </p>
                          )}
                      </Link>
                      {/* The same move for anyone not using a mouse — and for
                          touch, which fires no drag events at all. */}
                      {dragEnabled && (
                        <button
                          type="button"
                          onClick={() => openMove(record, null)}
                          className={cn(
                            "flex w-full items-center gap-1.5 border-t border-[hsl(var(--border))] px-3 py-1.5",
                            "text-xs text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--primary))]",
                          )}
                        >
                          <MoveRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
                          {t("platform.pipeline.move", {
                            defaultValue: "Move",
                          })}
                        </button>
                      )}
                    </li>
                  ))}

                  {column.count === 0 && column.records.length === 0 && (
                    <li className="p-3 text-center text-xs text-[hsl(var(--muted-foreground))]">
                      {t("platform.pipeline.empty", {
                        defaultValue: "Nothing here",
                      })}
                    </li>
                  )}

                  {/* The count above is the stage's; these cards are a page of
                      it. Say so rather than letting the column look complete. */}
                  {column.count > column.records.length && (
                    <li className="p-2 text-center text-xs text-[hsl(var(--muted-foreground))]">
                      {t("platform.pipeline.showing", {
                        shown: Math.min(
                          column.records.length,
                          CARDS_PER_COLUMN,
                        ),
                        total: column.count,
                        defaultValue: "Showing {{shown}} of {{total}}",
                      })}
                    </li>
                  )}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      {move && (
        <PlatformTransitionModal
          recordId={move.id}
          recordName={move.name}
          transitions={transitions}
          transitionsQuery={transitionsQuery}
          fields={fields}
          editPath={`/platform/${typeKey}/${move.id}/edit`}
          initialTransitionId={move.transitionId}
          isOpen
          onClose={() => setMove(null)}
        />
      )}
    </div>
  );
}
