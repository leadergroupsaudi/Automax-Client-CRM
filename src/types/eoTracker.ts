/**
 * Types for the EO Execution Tracker and Record Hierarchy endpoints.
 *
 *   GET /eo-records/tracker            — global commitments (AMAX-4709)
 *   GET /eo-records/:id/tracker        — per-record tracker
 *   GET /eo-records/:id/tree           — hierarchy (AMAX-4707)
 *
 * Shapes mirror the backend responses verified against the running server
 * on 2026-12-01; only the fields the UI consumes are typed.
 */

export type EoTrackerStatus =
  | "not_started"
  | "in_progress"
  | "overdue"
  | "done";

export interface EoTrackerBody {
  id: string;
  name: string;
  name_ar?: string;
}

export interface EoTrackerUser {
  id: string;
  name: string;
}

export interface EoTrackerOrigin {
  record_id: string;
  reference: string;
  type_key: string;
  type_name: string;
  type_name_ar?: string;
}

export interface EoTrackerStage {
  id: string;
  reference: string;
  subject_ar?: string;
  subject_en?: string;
  stage_number?: number;
  duration_weeks?: number;
  start_date?: string | null;
  end_date?: string | null;
  owning_body?: EoTrackerBody | null;
  body?: EoTrackerBody | null;
  output?: string;
  assignments?: EoTrackerCommitment[];
}

export interface EoTrackerCommitment {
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
  body?: EoTrackerBody | null;
  responsible?: EoTrackerUser | null;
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
  comes_from?: EoTrackerOrigin;
  status: EoTrackerStatus;
  tasks?: EoTrackerCommitment[];
}

/**
 * Query for GET /eo-records/tracker. Every array is sent as a repeated key
 * (`status=overdue&status=done`), which the server ORs within one filter and
 * ANDs across filters. Dates are inclusive YYYY-MM-DD.
 */
export interface EoTrackerListFilter {
  page?: number;
  limit?: number;
  search?: string;
  status?: EoTrackerStatus[];
  /** `eo_assignment` and/or `eo_task`. */
  record_type_key?: string[];
  body_id?: string[];
  responsible_id?: string[];
  due_from?: string;
  due_to?: string;
}

export interface EoTrackerListResponse {
  items: EoTrackerCommitment[];
  page: number;
  limit: number;
  total: number;
}

export interface EoTrackerSummary {
  assignments: number;
  tasks: number;
  closed_tasks: number;
  overdue_tasks: number;
  overdue_assignments: number;
}

export interface EoTrackerRecordSummary {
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
  body?: EoTrackerBody | null;
  responsible?: EoTrackerUser | null;
  start_date?: string | null;
  due_date?: string | null;
  closed_at?: string | null;
  completion_rate?: number | null;
  overdue?: boolean;
}

export interface EoTrackerPlan {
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

export interface EoRecordTrackerResponse {
  record: EoTrackerRecordSummary;
  plan: EoTrackerPlan | null;
  stages: EoTrackerStage[];
  assignments_without_stage: EoTrackerCommitment[];
  direct_tasks: EoTrackerCommitment[];
  summary: EoTrackerSummary;
  truncated: boolean;
}

export interface EoTreeNode {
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
  body?: EoTrackerBody | null;
  responsible?: EoTrackerUser | null;
  due_date?: string | null;
  closed_at?: string | null;
  completion_rate?: number | null;
  depth: number;
  children: EoTreeNode[];
}

export interface EoTreeResponse {
  root: EoTreeNode;
  total_nodes: number;
  max_depth: number;
  truncated: boolean;
}
