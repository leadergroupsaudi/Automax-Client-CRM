import type { ReportFilter } from "../types";
import type { PlatformRecordFilter } from "../types/platformRecord";

/**
 * ONE filter state, two query dialects.
 *
 * A filtered register and a filtered pipeline ask the same question of two
 * different endpoints. The register asks the record list; the board asks the
 * record list for its CARDS and the aggregate endpoint for its COLUMN TOTALS.
 * Those totals are the whole reason the board is worth more than a list, and
 * a board that filtered its cards but not its totals would show four cards
 * under a heading that said 2.4M — the one failure a pipeline must not have.
 *
 * So the filter lives in a PlatformRecordFilter, and this module translates it
 * for whichever endpoint is being asked. Both translations are derived from the
 * same object, so they cannot drift apart.
 */

/**
 * The instant a picked calendar day starts, in the reader's own timezone.
 *
 * `due_date` is a timestamptz and the picker gives a bare date. Anchoring to
 * LOCAL midnight rather than UTC is what makes "due today" mean the day the
 * reader is having: in Riyadh, a UTC-anchored range would start at 3am and
 * quietly drop everything due earlier that morning.
 */
const dayStart = (day: string): string | undefined => {
  const parts = day.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n)))
    return undefined;
  const [y, m, d] = parts;
  return new Date(y, m - 1, d, 0, 0, 0, 0).toISOString();
};

/** The last instant of a picked day, so `due_to` INCLUDES that day. */
const dayEnd = (day: string): string | undefined => {
  const parts = day.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n)))
    return undefined;
  const [y, m, d] = parts;
  return new Date(y, m - 1, d, 23, 59, 59, 999).toISOString();
};

/** A yyyy-mm-dd input value turned into the range bound it stands for. */
export const platformDueBounds = (filter: PlatformRecordFilter) => ({
  from: filter.due_from ? dayStart(filter.due_from) : undefined,
  to: filter.due_to ? dayEnd(filter.due_to) : undefined,
});

/**
 * Whether this filter can only be asked through POST /platform-records/search.
 *
 * GET is kept for everything it can answer: it caches, it is what every other
 * list route already uses, and a POST for a filter the query string could have
 * carried would be a gratuitous difference.
 */
export const platformNeedsSearchRoute = (f: PlatformRecordFilter): boolean =>
  !!(
    f.due_from ||
    f.due_to ||
    f.created_from ||
    f.created_to ||
    (f.values && Object.keys(f.values).length > 0)
  );

/**
 * The filter as the search route's BODY: array filters stay arrays, and the
 * two date ranges become the instants described above.
 */
export const platformSearchBody = (
  f: PlatformRecordFilter,
): Record<string, unknown> => {
  const due = platformDueBounds(f);
  const body: Record<string, unknown> = {
    search: f.search || undefined,
    record_type_id: f.record_type_id?.length ? f.record_type_id : undefined,
    state_id: f.state_id?.length ? f.state_id : undefined,
    owning_body_id: f.owning_body_id?.length ? f.owning_body_id : undefined,
    assigned_user_id: f.assigned_user_id?.length
      ? f.assigned_user_id
      : undefined,
    priority: f.priority?.length ? f.priority : undefined,
    sensitivity: f.sensitivity?.length ? f.sensitivity : undefined,
    source: f.source?.length ? f.source : undefined,
    parent_record_id: f.parent_record_id || undefined,
    due_from: due.from,
    due_to: due.to,
    created_from: f.created_from ? dayStart(f.created_from) : undefined,
    created_to: f.created_to ? dayEnd(f.created_to) : undefined,
    values: f.values && Object.keys(f.values).length > 0 ? f.values : undefined,
    sort_by: f.sort_by,
    sort_dir: f.sort_dir,
    page: f.page,
    limit: f.limit,
  };
  for (const key of Object.keys(body)) {
    if (body[key] === undefined) delete body[key];
  }
  return body;
};

/**
 * The same filter as the aggregate endpoint's filter list.
 *
 * `record_type_id` is deliberately NOT translated: the aggregate names its
 * record type with `data_source`, and repeating it as a filter would narrow a
 * board that is already scoped to one type.
 *
 * A type-specific field is named by its bare key, exactly as `group_by` names
 * it — platformReportExpr resolves a key that is not a record column against
 * the record's `values`, so the two sides agree without a second mapping.
 */
export const platformAggregateFilters = (
  f: PlatformRecordFilter,
): ReportFilter[] => {
  const out: ReportFilter[] = [];
  /*
   * `id` is the report BUILDER's own handle on a filter row — the server binds
   * only field, operator and value. One is given here so these filters are the
   * same shape as a saved report's, rather than a second nearly-identical type.
   *
   * The operators are the builder's dialect ("greater_than_or_equal", not
   * "gte"): repository.ReportOperator translates it, and using the same names
   * a saved report uses keeps one spelling in play.
   */
  const push = (
    field: string,
    operator: ReportFilter["operator"],
    value: ReportFilter["value"],
  ) => out.push({ id: `${field}:${operator}`, field, operator, value });

  const inList = (field: string, vals?: string[]) => {
    const kept = (vals ?? []).filter(Boolean);
    if (kept.length) push(field, "in", kept);
  };
  inList("state_id", f.state_id);
  inList("assigned_user_id", f.assigned_user_id);
  inList("owning_body_id", f.owning_body_id);
  inList("priority", f.priority);
  inList("sensitivity", f.sensitivity);
  inList("source", f.source);

  const due = platformDueBounds(f);
  if (due.from) push("due_date", "greater_than_or_equal", due.from);
  if (due.to) push("due_date", "less_than_or_equal", due.to);
  const createdFrom = f.created_from ? dayStart(f.created_from) : undefined;
  const createdTo = f.created_to ? dayEnd(f.created_to) : undefined;
  if (createdFrom) push("created_at", "greater_than_or_equal", createdFrom);
  if (createdTo) push("created_at", "less_than_or_equal", createdTo);

  for (const [key, value] of Object.entries(f.values ?? {})) {
    if (value) push(key, "equals", value);
  }

  /*
   * `search` is NOT translated. The register searches reference and both
   * subjects with ILIKE; the aggregate's filters are ANDed field comparisons,
   * and approximating it with one `contains` over one column would make the
   * totals disagree with the cards. Callers that cannot live with that
   * difference do not offer a search box — see the pipeline's showSearch.
   */
  return out;
};

/**
 * How many filters are narrowing this view, not counting the ones the route
 * itself pins (record type) or the paging and sort state.
 */
export const platformActiveFilterCount = (f: PlatformRecordFilter): number => {
  let n = 0;
  if (f.search) n += 1;
  if (f.state_id?.length) n += 1;
  if (f.assigned_user_id?.length) n += 1;
  if (f.owning_body_id?.length) n += 1;
  if (f.priority?.length) n += 1;
  if (f.source?.length) n += 1;
  if (f.sensitivity?.length) n += 1;
  if (f.due_from) n += 1;
  if (f.due_to) n += 1;
  n += Object.values(f.values ?? {}).filter(Boolean).length;
  return n;
};

/**
 * True when a due range reads backwards. The bar says so rather than sending
 * it: a from-after-to range matches nothing, and an empty register is a much
 * worse explanation than a sentence.
 */
export const platformDueRangeInverted = (f: PlatformRecordFilter): boolean =>
  !!(f.due_from && f.due_to && f.due_from > f.due_to);
