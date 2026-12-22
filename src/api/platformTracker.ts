import apiClient from "./client";
import type { ApiResponse } from "../types";
import type {
  PlatformRecordTrackerResponse,
  PlatformTrackerListFilter,
  PlatformTrackerListResponse,
  PlatformTreeResponse,
} from "../types/platformTracker";

const buildTrackerListParams = (
  f: PlatformTrackerListFilter,
): URLSearchParams => {
  const params = new URLSearchParams();
  if (f.page) params.append("page", String(f.page));
  if (f.limit) params.append("limit", String(f.limit));
  if (f.search) params.append("search", f.search);
  // Multi-valued filters go out as repeated keys, as the endpoint expects.
  for (const s of f.status ?? []) params.append("status", s);
  for (const k of f.record_type_key ?? []) params.append("record_type_key", k);
  for (const id of f.body_id ?? []) params.append("body_id", id);
  for (const id of f.responsible_id ?? []) params.append("responsible_id", id);
  if (f.due_from) params.append("due_from", f.due_from);
  if (f.due_to) params.append("due_to", f.due_to);
  return params;
};

export const platformTrackerApi = {
  /**
   * GET /platform-records/tracker — paginated list of every commitment (Assignment
   * or Task) the caller can see, sorted by due date. AMAX-4709.
   */
  list: async (
    filter: PlatformTrackerListFilter = {},
  ): Promise<ApiResponse<PlatformTrackerListResponse>> => {
    const res = await apiClient.get(
      `/platform-records/tracker?${buildTrackerListParams(filter)}`,
    );
    return res.data;
  },

  /**
   * GET /platform-records/:id/tracker — tracker for one Directive / Execution Plan
   * / Assignment: its plan, stages (with computed dates), assignments and
   * their tasks.
   */
  getForRecord: async (
    recordId: string,
  ): Promise<ApiResponse<PlatformRecordTrackerResponse>> => {
    const res = await apiClient.get(`/platform-records/${recordId}/tracker`);
    return res.data;
  },

  /**
   * GET /platform-records/:id/tree — the record's descendant tree, up to `depth`
   * levels. AMAX-4707.
   */
  getTree: async (
    recordId: string,
    depth = 6,
  ): Promise<ApiResponse<PlatformTreeResponse>> => {
    const res = await apiClient.get(
      `/platform-records/${recordId}/tree?depth=${depth}`,
    );
    return res.data;
  },
};
