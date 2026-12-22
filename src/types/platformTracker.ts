/**
 * Types for the EO Execution Tracker and Record Hierarchy endpoints.
 *
 *   GET /platform-records/tracker            — global commitments (AMAX-4709)
 *   GET /platform-records/:id/tracker        — per-record tracker
 *   GET /platform-records/:id/tree           — hierarchy (AMAX-4707)
 *
 * Shapes mirror the backend responses verified against the running server
 * on 2026-12-01; only the fields the UI consumes are typed.
 */

export type PlatformTrackerStatus =
  | "not_started"
  | "in_progress"
  | "overdue"
  | "done";

export interface PlatformTrackerBody {
  id: string;
  name: string;
  name_ar?: string;
}

export interface PlatformTrackerUser {
  id: string;
  name: string;
}

export interface PlatformTrackerOrigin {
  record_id: string;
  reference: string;
  type_key: string;
  type_name: string;
  type_name_ar?: string;
}

export interface PlatformTrackerStage {
  id: string;
  reference: string;
  subject_ar?: string;
  subject_en?: string;
  stage_number?: number;
  duration_weeks?: number;
  start_date?: string | null;
  end_date?: string | null;
  owning_body?: PlatformTrackerBody | null;
  body?: PlatformTrackerBody | null;
  output?: string;
  assignments?: PlatformTrackerCommitment[];
}

export interface PlatformTrackerCommitment {
  id: string;
  reference: string;
  record_type_key: string;
  record_type_name?: string;
  record_type_name_ar?: string;
  subject_ar?: string;
  subject_en?: string;
  description?: string;
  state_id?: string;
  state_code?: string;
  state_name?: string;
  state_name_ar?: string;
  body?: PlatformTrackerBody | null;
  responsible?: PlatformTrackerUser | null;
  start_date?: string | null;
  due_date?: string | null;
  closed_at?: string | null;
  completion_rate?: number | null;
  overdue?: boolean;
  stage?: {
    id: string;
    reference?: string;
    stage_number?: number;
  } | null;
  comes_from?: PlatformTrackerOrigin;
  status: PlatformTrackerStatus;
  tasks?: PlatformTrackerCommitment[];
}

/**
 * Query for GET /platform-records/tracker. Every array is sent as a repeated key
 * (`status=overdue&status=done`), which the server ORs within one filter and
 * ANDs across filters. Dates are inclusive YYYY-MM-DD.
 */
export interface PlatformTrackerListFilter {
  page?: number;
  limit?: number;
  search?: string;
  status?: PlatformTrackerStatus[];
  /** `platform_assignment` and/or `platform_task`. */
  record_type_key?: string[];
  body_id?: string[];
  responsible_id?: string[];
  due_from?: string;
  due_to?: string;
}

export interface PlatformTrackerListResponse {
  items: PlatformTrackerCommitment[];
  page: number;
  limit: number;
  total: number;
}

export interface PlatformTrackerSummary {
  assignments: number;
  tasks: number;
  closed_tasks: number;
  overdue_tasks: number;
  overdue_assignments: number;
}

export interface PlatformTrackerRecordSummary {
  id: string;
  reference: string;
  record_type_key: string;
  subject_ar?: string;
  subject_en?: string;
  description?: string;
  state_id?: string;
  state_code?: string;
  state_name?: string;
  state_name_ar?: string;
  body?: PlatformTrackerBody | null;
  responsible?: PlatformTrackerUser | null;
  start_date?: string | null;
  due_date?: string | null;
  closed_at?: string | null;
  completion_rate?: number | null;
  overdue?: boolean;
}

export interface PlatformTrackerPlan {
  id: string;
  reference: string;
  subject_ar?: string;
  subject_en?: string;
  state_code?: string;
  state_name?: string;
  state_name_ar?: string;
  plan_start?: string | null;
  plan_end?: string | null;
  total_weeks?: number | null;
}

export interface PlatformRecordTrackerResponse {
  record: PlatformTrackerRecordSummary;
  plan: PlatformTrackerPlan | null;
  stages: PlatformTrackerStage[];
  assignments_without_stage: PlatformTrackerCommitment[];
  direct_tasks: PlatformTrackerCommitment[];
  summary: PlatformTrackerSummary;
  truncated: boolean;
}

export interface PlatformTreeNode {
  id: string;
  reference: string;
  record_type_id: string;
  record_type_key: string;
  record_type_name?: string;
  record_type_name_ar?: string;
  parent_record_id: string | null;
  subject_ar?: string;
  subject_en?: string;
  state_id?: string;
  state_name?: string;
  state_name_ar?: string;
  priority?: string;
  sensitivity?: string;
  owning_body_id?: string | null;
  assigned_user_id?: string | null;
  body?: PlatformTrackerBody | null;
  responsible?: PlatformTrackerUser | null;
  due_date?: string | null;
  closed_at?: string | null;
  completion_rate?: number | null;
  depth: number;
  children: PlatformTreeNode[];
}

export interface PlatformTreeResponse {
  root: PlatformTreeNode;
  total_nodes: number;
  max_depth: number;
  truncated: boolean;
}
