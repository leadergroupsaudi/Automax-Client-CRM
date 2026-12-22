/**
 * Modules that are not part of this product. Hidden for all users (including
 * super admins): left out of navigation and redirected away from if opened by
 * direct link. The code is kept — to hide or bring back a module, edit this
 * list only.
 *
 * THIS IS A CRM. The codebase it grew from is a government case-management
 * system, and most of what it ships is not sales software: incident and
 * complaint registers, a fire-station dispatcher, citizen queries, the MOMRA
 * integration, and the Executive Office goal and KPI programme. None of that
 * belongs in front of a sales team, so it is hidden here rather than deleted.
 *
 * WHY HIDDEN AND NOT DELETED. These repos are still a verbatim copy of Automax
 * and share its whole history, so a fix made upstream can still be merged
 * across. Deleting ~60 pages would end that on the day it happened, and the
 * saving is invisible to the user either way: a hidden module is not in the
 * navigation, not on the dashboard, and not reachable by URL.
 *
 * WHAT IS DELIBERATELY NOT HERE. /call-centre stays: the telephony and
 * omnichannel work is the CRM's strongest column, and the proposal has it
 * landing on the record timeline in MVP 1. /workflows, /reports and /admin
 * stay because the engine is configured through them.
 */
export const HIDDEN_MODULE_PATHS = [
  // Government case management.
  "/incidents",
  "/requests",
  "/complaints",
  "/queries",
  // Emergency dispatch and its fleet.
  "/dispatcher",
  "/unit-management",
  // The Executive Office goal and KPI programme.
  "/goals",
  // A municipal integration with no CRM meaning.
  "/admin/momra-integration",
  // Admin lookups that only classify government cases. The CRM's own
  // equivalents (lead source, deal type, contact role) are record-type fields
  // defined by the seed, edited in the record-type designer.
  "/admin/classifications",
  "/admin/categories",
] as const;

export type HiddenModulePath = (typeof HIDDEN_MODULE_PATHS)[number];

/** True if the pathname is a hidden module's route or one of its sub-routes. */
export const isHiddenModulePath = (pathname: string): boolean =>
  HIDDEN_MODULE_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
