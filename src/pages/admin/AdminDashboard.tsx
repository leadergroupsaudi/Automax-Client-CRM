import React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  Users,
  Shield,
  Building2,
  MapPin,
  ArrowUpRight,
  TrendingUp,
  Activity,
  Clock,
  Sparkles,
  ArrowRight,
  Zap,
  UserPlus,
  Handshake,
  GitBranch,
} from "lucide-react";
import { useAuthStore } from "../../stores/authStore";
import {
  userApi,
  roleApi,
  departmentApi,
  workflowApi,
  actionLogApi,
} from "../../api/admin";
import { useEoRecordTypes, useEoRecords } from "../../hooks/useEoRecords";
import { usePermissions } from "../../hooks/usePermissions";
import { PERMISSIONS } from "../../constants/permissions";

interface StatCardProps {
  title: string;
  icon: React.ElementType;
  gradient: string;
  count: number;
  isLoading: boolean;
  href: string;
  change?: string;
  hasPermission?: boolean;
}

const StatCard: React.FC<StatCardProps> = ({
  title,
  icon: Icon,
  gradient,
  count,
  isLoading,
  href,
  change,
  hasPermission = true,
}) => {
  const { t } = useTranslation();
  const CardContent = (
    <div
      className={`relative overflow-hidden bg-card rounded-2xl border border-slate-200/60 p-6 transition-all duration-300 ${
        hasPermission
          ? "hover:shadow-xl hover:shadow-slate-200/50 dark:hover:shadow-card hover:border-slate-300/60 cursor-pointer"
          : "opacity-50 cursor-not-allowed"
      }`}
    >
      {/* Background gradient decoration */}
      <div
        className={`absolute -top-12 -end-12 w-32 h-32 rounded-full ${gradient} opacity-10 ${hasPermission ? "group-hover:opacity-20 group-hover:scale-125" : ""} transition-all duration-500`}
      />

      <div className="relative">
        <div className="flex items-start justify-between mb-4">
          <div
            className={`w-12 h-12 rounded-xl ${gradient} flex items-center justify-center shadow-lg`}
          >
            <Icon className="w-6 h-6 text-white" />
          </div>
          {hasPermission && (
            <ArrowUpRight className="w-5 h-5 rtl:-rotate-90 text-slate-300 group-hover:text-slate-500 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
          )}
        </div>

        <div>
          <p className="text-sm font-medium text-slate-500 mb-1">{title}</p>
          {isLoading ? (
            <div className="h-9 w-20 bg-slate-200 animate-pulse rounded-lg" />
          ) : (
            <p className="text-3xl font-bold ">{count.toLocaleString()}</p>
          )}
        </div>

        {change && (
          <div className="mt-3 flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-emerald-500" />
            <span className="text-sm font-medium text-emerald-600">
              {change}
            </span>
            <span className="text-sm text-slate-400">
              {t("adminDashboard.vsLastMonth")}
            </span>
          </div>
        )}
      </div>
    </div>
  );

  if (!hasPermission) {
    return <div className="group block">{CardContent}</div>;
  }

  return (
    <Link to={href} className="group block">
      {CardContent}
    </Link>
  );
};

export const AdminDashboard: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { user } = useAuthStore();
  const { hasPermission, isSuperAdmin } = usePermissions();

  const { data: usersData, isLoading: usersLoading } = useQuery({
    queryKey: ["admin", "users"],
    queryFn: () => userApi.list(1, 1),
  });

  const { data: rolesData, isLoading: rolesLoading } = useQuery({
    queryKey: ["admin", "roles"],
    queryFn: () => roleApi.list(),
  });

  const { data: departmentsData, isLoading: departmentsLoading } = useQuery({
    queryKey: ["admin", "departments"],
    queryFn: () => departmentApi.list(),
  });

  // How many records each of the CRM's two headline objects holds. The list
  // route carries the total, so a one-row page is the cheapest count there is;
  // there is no dedicated stats endpoint for a configured record type.
  const typesQuery = useEoRecordTypes();
  const typeIdFor = (key: string) =>
    typesQuery.data?.data?.find((t) => t.key === key)?.id;
  const leadTypeId = typeIdFor("crm_lead");
  const opportunityTypeId = typeIdFor("crm_opportunity");

  const leadsQuery = useEoRecords(
    { record_type_id: leadTypeId ? [leadTypeId] : [], limit: 1 },
    { enabled: !!leadTypeId },
  );
  const opportunitiesQuery = useEoRecords(
    { record_type_id: opportunityTypeId ? [opportunityTypeId] : [], limit: 1 },
    { enabled: !!opportunityTypeId },
  );

  const { data: workflowsData, isLoading: workflowsLoading } = useQuery({
    queryKey: ["workflows"],
    queryFn: () => workflowApi.list(),
  });

  // Dashboard-level permission checks
  const canViewAdminDashboard =
    isSuperAdmin || hasPermission(PERMISSIONS.DASHBOARD_ADMIN);
  const canViewRecords = isSuperAdmin || hasPermission(PERMISSIONS.EO_VIEW);
  const canViewWorkflowsDashboard =
    isSuperAdmin || hasPermission(PERMISSIONS.DASHBOARD_WORKFLOWS);

  const stats: StatCardProps[] = [
    {
      title: t("crm.leads.title", "Leads"),
      icon: UserPlus,
      // The same two colours the main dashboard spends: the objects are navy,
      // and the orange goes on the one where the money is.
      gradient: "bg-gradient-to-br from-[#16294A] to-[#0B1E3C]",
      count: leadsQuery.data?.total_items ?? 0,
      isLoading: typesQuery.isLoading || leadsQuery.isLoading,
      href: "/platform/crm_lead",
      hasPermission: canViewRecords,
    },
    {
      title: t("crm.opportunities.title", "Opportunities"),
      icon: Handshake,
      gradient: "bg-gradient-to-br from-[#ED411D] to-[#C42E10]",
      count: opportunitiesQuery.data?.total_items ?? 0,
      isLoading: typesQuery.isLoading || opportunitiesQuery.isLoading,
      href: "/platform/crm_opportunity",
      hasPermission: canViewRecords,
    },
    {
      title: t("nav.workflows"),
      icon: GitBranch,
      gradient: "bg-gradient-to-br from-cyan-500 to-teal-600",
      count: workflowsData?.data?.length ?? 0,
      isLoading: workflowsLoading,
      href: "/workflows",
      hasPermission: canViewWorkflowsDashboard,
    },
    {
      title: t("admin.totalUsers"),
      icon: Users,
      gradient: "bg-gradient-to-br from-blue-500 to-blue-600",
      count: usersData?.total_items ?? 0,
      isLoading: usersLoading,
      href: "/admin/users",
      hasPermission: canViewAdminDashboard,
    },
    {
      title: t("admin.totalRoles"),
      icon: Shield,
      gradient: "bg-gradient-to-br from-emerald-500 to-teal-600",
      count: rolesData?.data?.length ?? 0,
      isLoading: rolesLoading,
      href: "/admin/roles",
      hasPermission: canViewAdminDashboard,
    },
    {
      title: t("admin.departments"),
      icon: Building2,
      gradient: "bg-gradient-to-br from-purple-500 to-violet-600",
      count: departmentsData?.data?.length ?? 0,
      isLoading: departmentsLoading,
      href: "/admin/departments",
      hasPermission: canViewAdminDashboard,
    },
  ];

  const quickActions = [
    {
      title: t("crm.leads.title", "Leads"),
      description: t(
        "crm.leads.description",
        "Capture, qualify and convert new business",
      ),
      icon: UserPlus,
      href: "/platform/crm_lead",
      color: "text-[hsl(var(--primary))]",
      bg: "bg-[hsl(var(--primary))]/5 hover:bg-[hsl(var(--primary))]/10 dark:border-[hsl(var(--primary))]/40 ",
      hasPermission: canViewRecords,
    },
    {
      title: t("nav.workflows"),
      description: t("dashboard.designConfigure"),
      icon: GitBranch,
      href: "/workflows",
      color: "text-cyan-600 dark:text-cyan-400",
      bg: "bg-cyan-50 hover:bg-cyan-100 dark:border-cyan-500/40 ",
      hasPermission: canViewWorkflowsDashboard,
    },
    {
      title: t("admin.users"),
      description: t("dashboard.userAccessControl"),
      icon: Users,
      href: "/admin/users",
      color: "text-blue-600 dark:text-blue-400",
      bg: "bg-blue-50 hover:bg-blue-100 dark:border-blue-500/40",
      hasPermission: canViewAdminDashboard,
    },
    {
      title: t("admin.roles"),
      description: t("admin.permissions"),
      icon: Shield,
      href: "/admin/roles",
      color: "text-emerald-600 dark:text-emerald-400",
      bg: "bg-emerald-50 hover:bg-emerald-100 dark:border-emerald-500/40",
      hasPermission: canViewAdminDashboard,
    },
  ];

  /**
   * The five most recent entries of the real audit trail.
   *
   * What stood here was a hard-coded list — "New user registered,
   * john.doe@example.com, 2 min ago" and four more like it — rendered on
   * every deployment whatever had actually happened. An administrator cannot
   * tell an invented audit line from a real one by looking at it, which makes
   * a fabricated one worse than an empty panel.
   *
   * Asked only of a caller who may read the log; everyone else gets no panel
   * rather than a refusal.
   */
  const canViewLogs = hasPermission(PERMISSIONS.ACTION_LOGS_VIEW);
  const { data: logs, isLoading: logsLoading } = useQuery({
    queryKey: ["admin", "action-logs", "dashboard-recent"],
    queryFn: () => actionLogApi.list({ page: 1, limit: 5, sort: "desc" }),
    enabled: canViewLogs,
    staleTime: 30 * 1000,
  });
  const recentActivity = logs?.data ?? [];

  /**
   * WHEN it happened, not how long ago.
   *
   * "2 hours ago" reads from a clock the render cannot consult without
   * becoming impure, and it is the weaker answer anyway: an audit line is
   * evidence, and evidence carries a timestamp. Short date and time in the
   * reader's own locale.
   */
  const when = (iso: string) => {
    const at = new Date(iso);
    if (Number.isNaN(at.getTime())) return "";
    return new Intl.DateTimeFormat(i18n.language, {
      dateStyle: "short",
      timeStyle: "short",
    }).format(at);
  };

  const getActivityIcon = (module: string) => {
    switch (module) {
      case "users":
        return <Users className="w-4 h-4" />;
      case "roles":
        return <Shield className="w-4 h-4" />;
      case "departments":
        return <Building2 className="w-4 h-4" />;
      case "locations":
        return <MapPin className="w-4 h-4" />;
      default:
        return <Activity className="w-4 h-4" />;
    }
  };

  const getActivityColor = (module: string) => {
    switch (module) {
      case "users":
        return "bg-blue-100 text-blue-600";
      case "roles":
        return "bg-emerald-100 text-emerald-600";
      case "departments":
        return "bg-purple-100 text-purple-600";
      case "locations":
        return "bg-rose-100 text-rose-600";
      default:
        return "bg-slate-100 text-slate-600";
    }
  };

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden bg-linear-to-br rtl:bg-linear-to-bl from-primary to-accent rounded-3xl p-8 text-white">
        {/* Decorative elements */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-gradient-to-br from-blue-500/20 to-cyan-500/20 rounded-full blur-3xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <div className="flex items-center gap-2 px-3 py-1 bg-white/10 rounded-full backdrop-blur-sm">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span className="text-sm font-medium text-slate-200">
                  {t("admin.dashboard")}
                </span>
              </div>
            </div>
            <h1 className="text-3xl lg:text-4xl font-bold mb-2">
              {t("dashboard.welcome")}, {user?.first_name || user?.username}
            </h1>
            <p className="text-slate-300 text-lg max-w-xl">
              {t("dashboard.whatToWorkOn")}
            </p>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div>
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl font-bold ">{t("dashboard.title")}</h2>
            <p className="text-slate-500 text-sm">
              {t("dashboard.insightsLogs")}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {stats
            .filter((stat) => stat.hasPermission)
            .map((stat) => (
              <StatCard key={stat.title} {...stat} />
            ))}
        </div>
      </div>

      {/* Two Column Section */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Quick Actions */}
        <div className="lg:col-span-2">
          <div className="bg-card rounded-2xl border border-slate-200/60 p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-bold ">
                  {t("dashboard.quickActions")}
                </h3>
                <p className="text-sm text-slate-500">{t("common.actions")}</p>
              </div>
              <Zap className="w-5 h-5 text-amber-500" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              {quickActions.map((action) => {
                if (!action.hasPermission) {
                  return (
                    <div
                      key={action.title}
                      className="group p-4 rounded-xl bg-slate-100 opacity-50 cursor-not-allowed transition-all duration-200"
                    >
                      <action.icon className="w-6 h-6 text-slate-400 mb-3" />
                      <p className="font-semibold text-slate-500 text-sm">
                        {action.title}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {action.description}
                      </p>
                    </div>
                  );
                }
                return (
                  <Link
                    key={action.title}
                    to={action.href}
                    className={`group p-4 rounded-xl ${action.bg} dark:bg-white/5  dark:border  dark:hover:bg-white/10 backdrop-blur-xl transition-all duration-200`}
                  >
                    <action.icon className={`w-6 h-6 ${action.color}  mb-3`} />
                    <p className="font-semibold  text-sm">{action.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {action.description}
                    </p>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="lg:col-span-3">
          <div className="bg-card rounded-2xl border border-slate-200/60 p-6 h-full">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-bold ">{t("admin.actionLogs")}</h3>
                <p className="text-sm text-slate-500">
                  {t("dashboard.insightsLogs")}
                </p>
              </div>
              {hasPermission(PERMISSIONS.ACTION_LOGS_VIEW) && (
                <Link
                  to="/admin/action-logs"
                  className="text-sm font-medium text-violet-600 hover:text-violet-700 flex items-center gap-1 transition-colors"
                >
                  {t("dashboard.viewAll")}
                  <ArrowRight className="w-4 h-4" />
                </Link>
              )}
            </div>

            <div className="space-y-3">
              {!canViewLogs ? (
                <p className="text-sm text-slate-500">
                  {t(
                    "adminDashboard.logsNotYours",
                    "The audit trail is not available to you.",
                  )}
                </p>
              ) : logsLoading ? (
                <p className="text-sm text-slate-500">
                  {t("common.loading", "Loading…")}
                </p>
              ) : recentActivity.length === 0 ? (
                <p className="text-sm text-slate-500">
                  {t("adminDashboard.noActivity", "Nothing has happened yet.")}
                </p>
              ) : (
                recentActivity.map((activity) => (
                  <div
                    key={activity.id}
                    className="flex items-center gap-4 p-3 rounded-xl hover:bg-slate-50 transition-colors group"
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${getActivityColor(activity.module)}`}
                    >
                      {getActivityIcon(activity.module)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-700 group-hover:text-slate-900 transition-colors">
                        {activity.description || activity.action}
                      </p>
                      <p className="text-sm text-slate-500 truncate">
                        {activity.user?.username ||
                          activity.user?.email ||
                          activity.module}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-400 flex-shrink-0">
                      <Clock className="w-3.5 h-3.5" />
                      {when(activity.created_at)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
