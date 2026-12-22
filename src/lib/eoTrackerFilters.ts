import type { EoTrackerListFilter, EoTrackerStatus } from "../types/eoTracker";

/** Helpers shared by the Executive Tracker filter bar, page and table. */

export const EO_TRACKER_STATUSES: EoTrackerStatus[] = [
  "not_started",
  "in_progress",
  "overdue",
  "done",
];

/** The status labels live under camelCase keys in the locale files. */
export const EO_TRACKER_STATUS_I18N: Record<
  EoTrackerStatus,
  { key: string; fallback: string }
> = {
  not_started: { key: "eo.tracker.status.notStarted", fallback: "Not started" },
  in_progress: { key: "eo.tracker.status.inProgress", fallback: "In progress" },
  overdue: { key: "eo.tracker.status.overdue", fallback: "Overdue" },
  done: { key: "eo.tracker.status.done", fallback: "Done" },
};

/** True when both dates are set and the range runs backwards. */
export const isEoDueRangeInverted = (f: EoTrackerListFilter): boolean =>
  !!f.due_from && !!f.due_to && f.due_from > f.due_to;

/** True when any filter other than paging is set. */
export const hasEoTrackerFilters = (f: EoTrackerListFilter): boolean =>
  !!(
    f.search?.trim() ||
    f.status?.length ||
    f.record_type_key?.length ||
    f.body_id?.length ||
    f.responsible_id?.length ||
    f.due_from ||
    f.due_to
  );
