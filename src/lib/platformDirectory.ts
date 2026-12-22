import type { Department, User } from "../types";
import type { TreeSelectNode } from "../utils/treeUtils";

/**
 * Shapes the EO directory (GET /platform-records/directory) for the pickers that
 * consume it — the record form's org-unit fields and the tracker filters.
 */

/** Departments arrive as a Department tree; the tree pickers want nodes. */
export const platformDepartmentTreeNodes = (
  depts: Department[],
): TreeSelectNode[] =>
  depts
    .filter((d) => d.is_active !== false)
    .map((d) => ({
      id: d.id,
      name: d.name,
      name_ar: d.name_ar,
      type: d.type,
      children: d.children
        ? platformDepartmentTreeNodes(d.children)
        : undefined,
    }));

/** Every department in the tree, depth-first, for id → name lookups. */
export const flattenEoDepartments = (depts: Department[]): Department[] =>
  depts.flatMap((d) => [d, ...flattenEoDepartments(d.children ?? [])]);

/** "First Last", or the username when the user has no name on file. */
export const platformUserDisplayName = (u: User): string =>
  `${u.first_name ?? ""} ${u.last_name ?? ""}`.trim() || u.username;
