import React from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Loader2, AlertCircle, FileText } from "lucide-react";
import type {
  PlatformTrackerCommitment,
  PlatformTrackerStatus,
} from "../../types/platformTracker";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import { EO_TRACKER_STATUS_I18N } from "../../lib/platformTrackerFilters";

const STATUS_STYLES: Record<PlatformTrackerStatus, string> = {
  not_started:
    "bg-slate-100 text-slate-700 dark:bg-slate-700/40 dark:text-slate-200",
  in_progress:
    "bg-primary/10 text-primary dark:bg-primary/10/40 dark:text-primary",
  overdue: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
  done: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
};

// The APP's language, not the browser's: a reader who switched the interface
// to Arabic was still shown "Dec 24, 2026" because `undefined` here means
// "whatever the operating system is set to".
const formatDate = (iso: string | null | undefined, language: string) =>
  iso
    ? new Date(iso).toLocaleDateString(language === "ar" ? "ar-SA" : "en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "—";

const rowStatus = (row: PlatformTrackerCommitment): PlatformTrackerStatus => {
  if (row.status && row.status in STATUS_STYLES) return row.status;
  if (row.closed_at || row.state_code === "closed") return "done";
  if (row.overdue) return "overdue";
  return "in_progress";
};

interface Props {
  rows: PlatformTrackerCommitment[];
  isLoading?: boolean;
  error?: unknown;
  emptyMessage?: string;
  /** When true the "Record" (parent) column is hidden — useful on a per-record view. */
  hideOrigin?: boolean;
}

/**
 * Shared commitments table. Powers the Executive Tracker page and the record
 * detail page's tracker tab. Data shape matches GET /platform-records/tracker items
 * and the commitments nested inside GET /platform-records/:id/tracker.
 */
export const PlatformExecutionTracker: React.FC<Props> = ({
  rows,
  isLoading,
  error,
  emptyMessage,
  hideOrigin = false,
}) => {
  const { t, i18n } = useTranslation();
  const localize = useLocalizedField();

  /*
   * TWO COLUMNS THAT EARN THEIR PLACE OR DO NOT APPEAR.
   *
   * "Body" names the organizational unit a commitment sits under. A CRM has
   * none, so on every row it rendered an em dash — a sixth of the table's
   * width spent saying nothing, on the page a salesperson opens first.
   *
   * "Record" names what the item hangs off. In the office it is a different
   * record (a task under an assignment under a directive); for an activity
   * filed against nothing it is the item itself, so the column repeated the
   * reference already in column one.
   *
   * Both are decided from the rows rather than by a flag, so a deployment
   * that does use bodies keeps the column without configuring anything.
   */
  const showBody = rows.some((row) => !!row.body);
  const showOrigin =
    !hideOrigin &&
    rows.some((row) => !!row.comes_from && row.comes_from.record_id !== row.id);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-300 dark:border-red-700/60 bg-red-50 dark:bg-red-900/20 p-4 flex items-center gap-3">
        <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
        <p className="text-sm text-red-800 dark:text-red-300">
          {t(
            "platform.tracker.loadError",
            "Could not load the execution tracker. Please try again.",
          )}
        </p>
      </div>
    );
  }

  if (!rows.length) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/40 py-16 text-center">
        <FileText className="w-6 h-6 mx-auto mb-2 text-slate-300 dark:text-slate-600" />
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {emptyMessage ||
            t("platform.tracker.empty", "No commitments to show yet.")}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/40 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            <tr>
              <th className="text-left font-semibold px-4 py-3">
                {t("platform.tracker.col.reference", "Reference")}
              </th>
              <th className="text-left font-semibold px-4 py-3">
                {t("platform.tracker.col.subject", "Subject")}
              </th>
              {showBody && (
                <th className="text-left font-semibold px-4 py-3">
                  {t("platform.tracker.col.body", "Body")}
                </th>
              )}
              <th className="text-left font-semibold px-4 py-3">
                {t("platform.tracker.col.responsible", "Responsible")}
              </th>
              <th className="text-left font-semibold px-4 py-3">
                {t("platform.tracker.col.due", "Due date")}
              </th>
              <th className="text-left font-semibold px-4 py-3">
                {t("platform.tracker.col.status", "Status")}
              </th>
              {showOrigin && (
                <th className="text-left font-semibold px-4 py-3">
                  {t("platform.tracker.col.comesFrom", "Record")}
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const subject =
                localize(
                  row as unknown as Record<string, unknown>,
                  "subject",
                ) ||
                row.subject_en ||
                row.subject_ar ||
                "—";
              const typeName =
                localize(
                  row as unknown as Record<string, unknown>,
                  "record_type_name",
                ) ||
                row.record_type_name ||
                row.record_type_key;
              const bodyName = row.body
                ? localize(
                    row.body as unknown as Record<string, unknown>,
                    "name",
                  ) ||
                  row.body.name ||
                  "—"
                : "—";
              const stateName =
                localize(
                  row as unknown as Record<string, unknown>,
                  "state_name",
                ) ||
                row.state_name ||
                "—";
              const originName = row.comes_from
                ? localize(
                    row.comes_from as unknown as Record<string, unknown>,
                    "type_name",
                  ) || row.comes_from.type_name
                : "";
              return (
                <tr
                  key={row.id}
                  className="border-t border-slate-100 dark:border-slate-700/60 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                >
                  <td className="px-4 py-3 font-medium whitespace-nowrap">
                    <Link
                      to={`/platform/${row.record_type_key}/${row.id}`}
                      className="text-primary hover:underline"
                    >
                      {row.reference}
                    </Link>
                    <div className="text-xs text-slate-400">{typeName}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-700 dark:text-slate-200 max-w-md">
                    <div className="truncate" title={subject}>
                      {subject}
                    </div>
                    <div className="text-xs text-slate-400">{stateName}</div>
                  </td>
                  {showBody && (
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {bodyName}
                    </td>
                  )}
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                    {row.responsible?.name || "—"}
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {formatDate(row.due_date, i18n.language)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_STYLES[rowStatus(row)]}`}
                    >
                      {t(
                        EO_TRACKER_STATUS_I18N[rowStatus(row)].key,
                        EO_TRACKER_STATUS_I18N[rowStatus(row)].fallback,
                      )}
                    </span>
                  </td>
                  {showOrigin && (
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {row.comes_from ? (
                        <Link
                          to={`/platform/${row.comes_from.type_key}/${row.comes_from.record_id}`}
                          className="text-primary hover:underline"
                        >
                          {row.comes_from.reference}
                        </Link>
                      ) : (
                        "—"
                      )}
                      {row.comes_from && (
                        <div className="text-xs text-slate-400">
                          {originName}
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
