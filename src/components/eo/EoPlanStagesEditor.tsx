import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Trash2 } from "lucide-react";
import { TreeSelect } from "../ui/TreeSelect";
import { useEoDepartmentDirectory } from "../../hooks/useEoRecords";
import type { Department } from "../../types";
import type { TreeSelectNode } from "../../utils/treeUtils";
import { emptyStageRow, type EoPlanStageRow } from "../../lib/eoPlanStages";

const toTreeNodes = (depts: Department[]): TreeSelectNode[] =>
  depts
    .filter((d) => d.is_active !== false)
    .map((d) => ({
      id: d.id,
      name: d.name,
      name_ar: d.name_ar,
      type: d.type,
      children: d.children ? toTreeNodes(d.children) : undefined,
    }));

const inputClasses =
  "w-full px-3 py-2 bg-[hsl(var(--background))] border-2 border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all disabled:opacity-60";

interface EoPlanStagesEditorProps {
  rows: EoPlanStageRow[];
  onChange: React.Dispatch<React.SetStateAction<EoPlanStageRow[]>>;
  error?: string;
  disabled?: boolean;
}

export const EoPlanStagesEditor: React.FC<EoPlanStagesEditorProps> = ({
  rows,
  onChange,
  error,
  disabled = false,
}) => {
  const { t } = useTranslation();

  const departmentsQuery = useEoDepartmentDirectory();
  const departmentTree = useMemo(
    () => toTreeNodes(departmentsQuery.data?.data ?? []),
    [departmentsQuery.data],
  );

  const totalWeeks = rows.reduce((sum, r) => {
    const n = Number(r.weeks);
    return Number.isFinite(n) && n > 0 ? sum + n : sum;
  }, 0);

  const update = (index: number, patch: Partial<EoPlanStageRow>) =>
    onChange(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  const remove = (index: number) => {
    const next = rows.filter((_, i) => i !== index);
    onChange(next.length ? next : [emptyStageRow()]);
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-6 space-y-3">
      <div className="flex flex-wrap items-baseline gap-2">
        <h3 className="text-sm font-semibold text-[hsl(var(--foreground))]">
          {t("eo.plan.stages.title", "Stages")}
          <span className="text-red-500 ms-0.5">*</span>
        </h3>
        <p className="text-sm text-[hsl(var(--muted-foreground))]">
          {t(
            "eo.plan.stages.hint",
            "Add one row per stage. The total duration is calculated automatically.",
          )}
        </p>
      </div>

      <div
        className={`overflow-x-auto rounded-lg border ${error ? "border-red-400" : "border-[hsl(var(--border))]"}`}
      >
        <table className="w-full text-sm">
          <thead className="bg-blue-900 text-white">
            <tr>
              <th className="px-3 py-2 text-start font-medium min-w-[180px]">
                {t("eo.plan.stages.name", "Stage name")}
              </th>
              <th className="px-3 py-2 text-start font-medium w-28">
                {t("eo.plan.stages.weeks", "Duration (weeks)")}
              </th>
              <th className="px-3 py-2 text-start font-medium min-w-[200px]">
                {t("eo.plan.stages.body", "Owning body")}
              </th>
              <th className="px-3 py-2 text-start font-medium min-w-[200px]">
                {t("eo.plan.stages.output", "Expected output")}
              </th>
              <th className="w-10" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr
                key={i}
                className="border-t border-[hsl(var(--border))] align-top"
              >
                <td className="px-3 py-2">
                  <input
                    type="text"
                    value={row.stage}
                    disabled={disabled}
                    onChange={(e) => update(i, { stage: e.target.value })}
                    placeholder={t(
                      "eo.plan.stages.namePlaceholder",
                      "e.g. Process mapping",
                    )}
                    className={inputClasses}
                  />
                </td>
                <td className="px-3 py-2">
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={row.weeks}
                    disabled={disabled}
                    onChange={(e) => update(i, { weeks: e.target.value })}
                    placeholder={t("eo.plan.stages.weeksPlaceholder", "e.g. 2")}
                    className={inputClasses}
                  />
                </td>
                <td className="px-3 py-2">
                  <TreeSelect
                    data={departmentTree}
                    value={row.body}
                    onChange={(id) => update(i, { body: id })}
                    disabled={disabled || departmentsQuery.isLoading}
                    placeholder={t(
                      "eo.plan.stages.bodyPlaceholder",
                      "Select a body",
                    )}
                  />
                </td>
                <td className="px-3 py-2">
                  <input
                    type="text"
                    value={row.output}
                    disabled={disabled}
                    onChange={(e) => update(i, { output: e.target.value })}
                    placeholder={t(
                      "eo.plan.stages.outputPlaceholder",
                      "e.g. Signed process map",
                    )}
                    className={inputClasses}
                  />
                </td>
                <td className="px-2 py-2 text-center">
                  <button
                    type="button"
                    onClick={() => remove(i)}
                    disabled={disabled}
                    title={t("eo.plan.stages.remove", "Remove stage")}
                    aria-label={t("eo.plan.stages.remove", "Remove stage")}
                    className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
            <tr className="border-t border-[hsl(var(--border))]">
              <td colSpan={5} className="px-3 py-2">
                <button
                  type="button"
                  onClick={() => onChange([...rows, emptyStageRow()])}
                  disabled={disabled}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  {t("eo.plan.stages.add", "Add stage")}
                </button>
              </td>
            </tr>
            <tr className="border-t border-[hsl(var(--border))] bg-slate-50 dark:bg-slate-900/40">
              <td className="px-3 py-2 font-semibold">
                {t("eo.plan.stages.total", "Total duration")}
              </td>
              <td
                colSpan={4}
                className="px-3 py-2 font-semibold text-blue-600 dark:text-blue-400"
              >
                {t("eo.plan.stages.weeksValue", {
                  count: totalWeeks,
                  defaultValue: "{{count}} weeks",
                })}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      {error && (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  );
};

export default EoPlanStagesEditor;
