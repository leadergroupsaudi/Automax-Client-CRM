import React from "react";
import { useTranslation } from "react-i18next";
import {
  AlertCircle,
  FileText,
  Users,
  Building2,
  MapPin,
  GitBranch,
  BarChart3,
  Tag,
  Database,
  Phone,
  Megaphone,
  Swords,
  UserPlus,
  Calendar,
  Handshake,
  UsersRound,
  CheckSquare,
  Briefcase,
  Target,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { ReportDataSource } from "../../types";
import { isPerformanceDataSource } from "../../constants/reportFields";
import { useReportDataSources } from "@/hooks/useReportDataSources";

interface DataSourceSelectorProps {
  value: ReportDataSource | null;
  onChange: (source: ReportDataSource) => void;
}

const iconMap: Record<string, React.ElementType> = {
  AlertCircle,
  FileText,
  Users,
  Building2,
  MapPin,
  GitBranch,
  BarChart3,
  Tag,
  Database,
};

/**
 * A record type's configured icon, in lucide's own kebab-case spelling, as the
 * type designer stores it. Named explicitly rather than resolved out of
 * lucide's full index so that choosing an icon in the designer cannot pull the
 * entire icon set into this bundle.
 *
 * An icon this map does not know falls back to the generic one, which is the
 * right answer for a type somebody configured with something exotic: a plain
 * tile beats a missing tile.
 */
const recordTypeIcons: Record<string, React.ElementType> = {
  "building-2": Building2,
  phone: Phone,
  megaphone: Megaphone,
  swords: Swords,
  users: Users,
  "user-plus": UserPlus,
  calendar: Calendar,
  handshake: Handshake,
  "users-round": UsersRound,
  "check-square": CheckSquare,
  "map-pin": MapPin,
  briefcase: Briefcase,
  target: Target,
  "file-text": FileText,
};

// The nine tiles below are hand-built: they carry their own icon, their own
// translated description, and in four cases a sub-selector for a variant the
// server treats as a separate source. Every data source the server names and
// no tile covers gets a plain tile after them, so a record type configured in
// the designer can be chosen without anyone editing this file.
//
// The variants belong to the tile that offers them, or they would appear
// twice: once in their tile's dropdown and once as a tile of their own.
const tileCovers: Record<string, string[]> = {
  users: ["users", "users_performance"],
  locations_by_status: [
    "locations_by_status",
    "locations_by_count",
    "locations",
  ],
  classifications_by_status: [
    "classifications_by_status",
    "classifications_by_count",
    "classifications",
  ],
  performance_department: [
    "performance_department",
    "performance_closure",
    "performance_sla",
    "performance_channel",
  ],
};

const dataSources: {
  key: ReportDataSource;
  labelKey: string;
  descKey: string;
  icon: string;
}[] = [
  {
    key: "incidents",
    labelKey: "reports.dataSources.incidents",
    descKey: "reports.dataSources.incidentsDesc",
    icon: "AlertCircle",
  },
  {
    key: "requests",
    labelKey: "reports.dataSources.requests",
    descKey: "reports.dataSources.requestsDesc",
    icon: "FileText",
  },
  {
    key: "action_logs",
    labelKey: "reports.dataSources.actionLogs",
    descKey: "reports.dataSources.actionLogsDesc",
    icon: "FileText",
  },
  {
    key: "users",
    labelKey: "reports.dataSources.users",
    descKey: "reports.dataSources.usersDesc",
    icon: "Users",
  },
  {
    key: "departments",
    labelKey: "reports.dataSources.departments",
    descKey: "reports.dataSources.departmentsDesc",
    icon: "Building2",
  },
  {
    key: "locations_by_status",
    labelKey: "reports.dataSources.locations",
    descKey: "reports.dataSources.locationsDesc",
    icon: "MapPin",
  },
  {
    key: "classifications_by_status",
    labelKey: "reports.dataSources.classifications",
    descKey: "reports.dataSources.classificationsDesc",
    icon: "Tag",
  },
  {
    key: "workflows",
    labelKey: "reports.dataSources.workflows",
    descKey: "reports.dataSources.workflowsDesc",
    icon: "GitBranch",
  },
  {
    key: "performance_department",
    labelKey: "reports.dataSources.performance",
    descKey: "reports.dataSources.performanceDesc",
    icon: "BarChart3",
  },
];

const performanceTypes: { key: ReportDataSource; labelKey: string }[] = [
  {
    key: "performance_department",
    labelKey: "reports.dataSources.performance_types.department",
  },
  {
    key: "performance_closure",
    labelKey: "reports.dataSources.performance_types.closure",
  },
  {
    key: "performance_sla",
    labelKey: "reports.dataSources.performance_types.sla",
  },
  {
    key: "performance_channel",
    labelKey: "reports.dataSources.performance_types.channel",
  },
];

export const DataSourceSelector: React.FC<DataSourceSelectorProps> = ({
  value,
  onChange,
}) => {
  const { t, i18n } = useTranslation();
  const { sources } = useReportDataSources();

  const offered = React.useMemo(
    () => new Set(sources.map((source) => source.name)),
    [sources],
  );

  /*
   * Only the hand-built tiles the server still offers.
   *
   * These nine are written into this file, so without this check they are
   * drawn whatever the deployment is. A CRM answers the catalogue with its
   * eleven registers and nothing else, and the builder went on showing
   * Incidents, Action Logs and SLA performance beside them - tiles that lead
   * to an empty table and no explanation, because the question they ask is one
   * this database cannot answer. A tile now has to be backed by a source the
   * server named.
   */
  const builtIn = React.useMemo(
    () =>
      dataSources.filter((tile) =>
        (tileCovers[tile.key] ?? [tile.key]).some((name) => offered.has(name)),
      ),
    [offered],
  );

  // Whatever the server offers that no hand-built tile already covers.
  const discovered = React.useMemo(() => {
    const covered = new Set<string>();
    for (const tile of builtIn) {
      for (const name of tileCovers[tile.key] ?? [tile.key]) covered.add(name);
    }
    return sources.filter((source) => !covered.has(source.name));
  }, [sources, builtIn]);

  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3">
      {builtIn.map((source) => {
        const Icon = iconMap[source.icon] || AlertCircle;
        const isSelected =
          value === source.key ||
          (source.key === "locations_by_status" &&
            value === "locations_by_count") ||
          (source.key === "classifications_by_status" &&
            value === "classifications_by_count") ||
          (source.key === "users" && value === "users_performance") ||
          (source.key === "performance_department" &&
            isPerformanceDataSource(value));

        return (
          <button
            key={source.key}
            type="button"
            onClick={() => onChange(source.key)}
            className={cn(
              "flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all min-h-[120px] min-w-0",
              isSelected
                ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.1)]"
                : "border-[hsl(var(--border))] bg-[hsl(var(--card))] hover:border-[hsl(var(--primary)/0.5)]",
            )}
          >
            <div
              className={cn(
                "w-10 h-10 shrink-0 rounded-lg flex items-center justify-center",
                isSelected
                  ? "bg-[hsl(var(--primary))] text-white"
                  : "bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]",
              )}
            >
              <Icon className="w-5 h-5" />
            </div>
            <div className="text-center w-full min-w-0">
              <p
                className={cn(
                  "text-sm font-medium break-words",
                  isSelected
                    ? "text-[hsl(var(--primary))]"
                    : "text-[hsl(var(--foreground))]",
                )}
              >
                {t(source.labelKey)}
              </p>

              {source.key === "locations_by_status" && isSelected ? (
                <select
                  value={value || "locations_by_status"}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => onChange(e.target.value as ReportDataSource)}
                  className="mt-2 w-full p-1 text-[10px] border rounded bg-white dark:bg-slate-800 text-black dark:text-white focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="locations_by_status">
                    {t("reports.dataSources.location_types.status")}
                  </option>
                  <option value="locations_by_count">
                    {t("reports.dataSources.location_types.count")}
                  </option>
                </select>
              ) : source.key === "classifications_by_status" && isSelected ? (
                <select
                  value={value || "classifications_by_status"}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => onChange(e.target.value as ReportDataSource)}
                  className="mt-2 w-full p-1 text-[10px] border rounded bg-white dark:bg-slate-800 text-black dark:text-white focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="classifications_by_status">
                    {t("reports.dataSources.classification_types.status")}
                  </option>
                  <option value="classifications_by_count">
                    {t("reports.dataSources.classification_types.count")}
                  </option>
                </select>
              ) : source.key === "users" && isSelected ? (
                <select
                  value={value || "users"}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => onChange(e.target.value as ReportDataSource)}
                  className="mt-2 w-full p-1 text-[10px] border rounded bg-white dark:bg-slate-800 text-black dark:text-white focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="users">
                    {t("reports.dataSources.user_types.standard")}
                  </option>
                  <option value="users_performance">
                    {t("reports.dataSources.user_types.performance")}
                  </option>
                </select>
              ) : source.key === "performance_department" && isSelected ? (
                <select
                  value={value || "performance_department"}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => onChange(e.target.value as ReportDataSource)}
                  className="mt-2 w-full p-1 text-[10px] border rounded bg-white dark:bg-slate-800 text-black dark:text-white focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  {performanceTypes.map((type) => (
                    <option key={type.key} value={type.key}>
                      {t(type.labelKey)}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5 line-clamp-2 break-words">
                  {t(source.descKey)}
                </p>
              )}
            </div>
          </button>
        );
      })}

      {discovered.map((source) => {
        const isSelected = value === source.name;
        const label =
          i18n.language === "ar" && source.label_ar
            ? source.label_ar
            : source.label;
        // The register's own icon, so the tile for Leads is the one the Leads
        // register wears rather than a database cylinder standing in for
        // every record type alike.
        const Icon = (source.icon && recordTypeIcons[source.icon]) || Database;
        return (
          <button
            key={source.name}
            type="button"
            onClick={() => onChange(source.name)}
            className={cn(
              "flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all min-h-[120px] min-w-0",
              isSelected
                ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.1)]"
                : "border-[hsl(var(--border))] bg-[hsl(var(--card))] hover:border-[hsl(var(--primary)/0.5)]",
            )}
          >
            <div
              className={cn(
                "w-10 h-10 shrink-0 rounded-lg flex items-center justify-center",
                isSelected
                  ? "bg-[hsl(var(--primary))] text-white"
                  : "bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]",
              )}
            >
              <Icon className="w-5 h-5" />
            </div>
            <div className="text-center w-full min-w-0">
              <p
                className={cn(
                  "text-sm font-medium break-words",
                  isSelected
                    ? "text-[hsl(var(--primary))]"
                    : "text-[hsl(var(--foreground))]",
                )}
              >
                {label}
              </p>
              <p className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5 line-clamp-2 break-words">
                {t("reports.dataSources.recordCount", {
                  count: source.fields.length,
                  defaultValue: "{{count}} fields",
                })}
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
};

export default DataSourceSelector;
