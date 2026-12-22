import type {
  PlatformTrackerListFilter,
  PlatformTrackerStatus,
} from "../types/platformTracker";

/** Helpers shared by the Executive Tracker filter bar, page and table. */

export const EO_TRACKER_STATUSES: PlatformTrackerStatus[] = [
  "not_started",
  "in_progress",
  "overdue",
  "done",
];

/** The status labels live under camelCase keys in the locale files. */
export const EO_TRACKER_STATUS_I18N: Record<
  PlatformTrackerStatus,
  { key: string; fallback: string }
> = {
  not_started: {
    key: "platform.tracker.status.notStarted",
    fallback: "Not started",
  },
  in_progress: {
    key: "platform.tracker.status.inProgress",
    fallback: "In progress",
  },
  overdue: { key: "platform.tracker.status.overdue", fallback: "Overdue" },
  done: { key: "platform.tracker.status.done", fallback: "Done" },
};

/** True when both dates are set and the range runs backwards. */
export const isEoDueRangeInverted = (f: PlatformTrackerListFilter): boolean =>
  !!f.due_from && !!f.due_to && f.due_from > f.due_to;

/** True when any filter other than paging is set. */
export const hasEoTrackerFilters = (f: PlatformTrackerListFilter): boolean =>
  !!(
    f.search?.trim() ||
    f.status?.length ||
    f.record_type_key?.length ||
    f.body_id?.length ||
    f.responsible_id?.length ||
    f.due_from ||
    f.due_to
  );
