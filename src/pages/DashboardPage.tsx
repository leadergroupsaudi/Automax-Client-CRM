import React from "react";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { useAuthStore } from "../stores/authStore";
import { usePermissions } from "../hooks/usePermissions";
import { useLicense } from "../hooks/useLicense";
import { PERMISSIONS } from "../constants/permissions";
import { applicationLinkApi } from "../api/applicationLinks";
import { ssoApi } from "../api/sso";
import { ApplicationLinkSubModal } from "../components/ui/ApplicationLinkSubModal";
import type { ApplicationLink } from "../types";
import {
  Settings,
  UserPlus,
  GitBranch,
  KanbanSquare,
  ChartColumnBig,
  FileBarChart,
  ArrowRight,
  Sparkles,
  Building2,
  Users,
  Handshake,
  PhoneCallIcon,
  ExternalLink,
  Layers,
  CheckSquare,
} from "lucide-react";
import { getApplicationLinkIcon as getIconComponent } from "../constants/applicationLinkIcons";

interface NavigationCard {
  title: string;
  subtitle: string;
  description: string;
  href: string;
  icon: React.ElementType;
  gradient: string;
  shadowColor: string;
  // "solid" (default) paints the card in its gradient with white type —
  // the five CRM objects, which are the work. "quiet" is a plain card
  // surface with a tinted icon: the supporting tools, which should not
  // compete with them for attention.
  tone?: "solid" | "quiet";
  permissions: string[];
  // Optional license feature code. If set and the feature is not licensed,
  // the card is hidden. Undefined for cards that point at foundational
  // modules (admin panel, etc.) which are always available.
  licenseFeature?: string;
}

// Normalize stored image paths: "application-links/x.jpg" → "/application-links/x.jpg"
const resolveImageUrl = (url: string) => {
  if (!url) return "";
  if (url.startsWith("http") || url.startsWith("/")) return url;
  return `/${url}`;
};

// Helper to get gradient classes by color name
const getGradientClasses = (color: string) => {
  const gradients: Record<string, string> = {
    blue: "from-blue-500 to-cyan-500",
    violet: "from-violet-500 to-purple-600",
    emerald: "from-emerald-500 to-teal-600",
    amber: "from-amber-500 to-orange-600",
    rose: "from-rose-500 to-pink-600",
    orange: "from-orange-500 to-red-600",
  };
  return gradients[color] || "from-blue-500 to-cyan-500";
};

const getShadowColor = (color: string) => {
  const shadows: Record<string, string> = {
    blue: "shadow-blue-500/20",
    violet: "shadow-violet-500/20",
    emerald: "shadow-emerald-500/20",
    amber: "shadow-amber-500/20",
    rose: "shadow-rose-500/20",
    orange: "shadow-orange-500/20",
  };
  return shadows[color] || "shadow-blue-500/20";
};

export const DashboardPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const { hasAnyPermission, hasPermission, isSuperAdmin } = usePermissions();
  const { isFeatureLicensed, hasLicense } = useLicense();
  const [brokenImages, setBrokenImages] = React.useState<Set<string>>(
    new Set(),
  );
  const [subLinksParent, setSubLinksParent] =
    React.useState<ApplicationLink | null>(null);
  const handleImageError = (id: string) =>
    setBrokenImages((prev) => new Set(prev).add(id));

  const canAccessAppLinks =
    isSuperAdmin || hasPermission(PERMISSIONS.APPLICATION_LINKS_DASHBOARD);

  // Fetch active application links — only if the user has dashboard permission
  const { data: appLinksResponse } = useQuery({
    queryKey: ["application-links"],
    queryFn: () => applicationLinkApi.listActive(),
    enabled: canAccessAppLinks,
  });

  const applicationLinks = canAccessAppLinks
    ? appLinksResponse?.data || []
    : [];

  // THE CRM ENTRY POINTS ARE RECORD-TYPE ROUTES. Leads, Accounts, Contacts,
  // Deals and Tasks are not pages anyone wrote: they are the five record types
  // the CRM seed configures on the platform engine, and /platform/:typeKey is
  // the engine's own register for one of them. That is why adding a sixth
  // object later is a configuration change and a line in this array, not a
  // feature.
  //
  // They share the engine's licence feature and its view permission, because
  // that is what actually gates them on the server.
  //
  // COLOUR CARRIES ONE BIT, NOT NINE. The brand is two colours: the FoxCRM
  // navy and the fox's orange. So the objects you keep records in are all the
  // same navy — they are the same kind of thing, and their icon and label say
  // which — and the orange is spent once, on the card where the money is.
  // Four shades of navy would have been decoration pretending to be meaning.
  const crmObjectCards: NavigationCard[] = [
    {
      title: t("crm.leads.title", "Leads"),
      subtitle: t("crm.leads.subtitle", "Top of the funnel"),
      description: t(
        "crm.leads.description",
        "Capture, qualify and convert new business",
      ),
      href: "/platform/crm_lead",
      icon: UserPlus,
      gradient: "from-[#16294A] to-[#0B1E3C]",
      shadowColor: "shadow-blue-500/20",
      permissions: [PERMISSIONS.EO_VIEW],
      licenseFeature: "platform_engine",
    },
    {
      title: t("crm.accounts.title", "Accounts"),
      subtitle: t("crm.accounts.subtitle", "Customer companies"),
      description: t(
        "crm.accounts.description",
        "Companies you sell to, and who sits under whom",
      ),
      href: "/platform/crm_account",
      icon: Building2,
      gradient: "from-[#16294A] to-[#0B1E3C]",
      shadowColor: "shadow-indigo-500/20",
      permissions: [PERMISSIONS.EO_VIEW],
      licenseFeature: "platform_engine",
    },
    {
      title: t("crm.contacts.title", "Contacts"),
      subtitle: t("crm.contacts.subtitle", "People"),
      description: t(
        "crm.contacts.description",
        "The people at those companies and how to reach them",
      ),
      href: "/platform/crm_contact",
      icon: Users,
      gradient: "from-[#16294A] to-[#0B1E3C]",
      shadowColor: "shadow-pink-500/20",
      permissions: [PERMISSIONS.EO_VIEW],
      licenseFeature: "platform_engine",
    },
    {
      title: t("crm.opportunities.title", "Opportunities"),
      subtitle: t("crm.opportunities.subtitle", "Pipeline"),
      description: t(
        "crm.opportunities.description",
        "Open business by stage, value and expected close",
      ),
      href: "/platform/crm_opportunity",
      icon: Handshake,
      gradient: "from-[#ED411D] to-[#C42E10]",
      shadowColor: "shadow-emerald-500/20",
      permissions: [PERMISSIONS.EO_VIEW],
      licenseFeature: "platform_engine",
    },
    {
      title: t("crm.tasks.title", "Tasks"),
      subtitle: t("crm.tasks.subtitle", "Follow-ups"),
      description: t(
        "crm.tasks.description",
        "Calls, meetings and follow-ups due on your records",
      ),
      href: "/platform/crm_task",
      icon: CheckSquare,
      gradient: "from-[#16294A] to-[#0B1E3C]",
      shadowColor: "shadow-amber-600/20",
      permissions: [PERMISSIONS.EO_VIEW],
      licenseFeature: "platform_engine",
    },
  ];

  const navigationCards: NavigationCard[] = [
    ...crmObjectCards,
    {
      // A VIEW, not a sixth object — which is why it sits here rather than in
      // the array above, and why it is quiet: the board shows the deals the
      // Opportunities card already owns, arranged by stage. The orange stays
      // spent once, on that card.
      title: t("crm.pipelineBoard.title", "Pipeline"),
      subtitle: t("crm.pipelineBoard.subtitle", "Deals by stage"),
      description: t(
        "crm.pipelineBoard.description",
        "Every open deal on one board, with the value sitting in each stage",
      ),
      href: "/platform/crm_opportunity/pipeline",
      icon: KanbanSquare,
      gradient: "from-[#16294A] to-[#0B1E3C]",
      tone: "quiet",
      shadowColor: "shadow-slate-500/20",
      permissions: [PERMISSIONS.EO_VIEW],
      licenseFeature: "platform_engine",
    },
    {
      // The other view onto the same deals: the board says where each one is,
      // this says what the whole of it is worth. Quiet for the same reason.
      title: t("crm.salesDashboard.title", "Sales dashboard"),
      subtitle: t("crm.salesDashboardCard.subtitle", "Pipeline in figures"),
      description: t(
        "crm.salesDashboardCard.description",
        "What the pipeline is worth, who is carrying it, and why deals close",
      ),
      href: "/platform/sales-dashboard",
      icon: ChartColumnBig,
      gradient: "from-[#16294A] to-[#0B1E3C]",
      tone: "quiet",
      shadowColor: "shadow-slate-500/20",
      permissions: [PERMISSIONS.EO_VIEW],
      licenseFeature: "platform_engine",
    },
    {
      title: t("dashboard.callCentreManagement"),
      subtitle: t("dashboard.callCentre"),
      description: t("dashboard.viewCall"),
      href: "/call-centre",
      icon: PhoneCallIcon,
      gradient: "from-[#EF5C39] to-[#9D3A22]",
      tone: "quiet",
      shadowColor: "shadow-orange-500/20",
      permissions: [PERMISSIONS.DASHBOARD_CALL_CENTRE],
      licenseFeature: "call_centre",
    },
    {
      title: t("dashboard.reportsAnalytics"),
      subtitle: t("dashboard.insightsLogs"),
      description: t("dashboard.viewReportsLogs"),
      href: "/reports",
      icon: FileBarChart,
      gradient: "from-[#5ABEAA] to-[#25A78E]",
      tone: "quiet",
      shadowColor: "shadow-teal-500/20",
      permissions: [PERMISSIONS.REPORTS_VIEW],
      licenseFeature: "reports",
    },
    {
      title: t("dashboard.workflowManagement"),
      subtitle: t("crm.workflows.subtitle", "Stages and approvals"),
      description: t(
        "crm.workflows.description",
        "Pipelines, stage gates and approval rules",
      ),
      href: "/workflows",
      icon: GitBranch,
      gradient: "from-[#0EA5E9] to-[#0369A1]",
      tone: "quiet",
      shadowColor: "shadow-sky-500/20",
      permissions: [PERMISSIONS.DASHBOARD_WORKFLOWS],
      licenseFeature: "workflows",
    },
    {
      title: t("dashboard.adminPanel"),
      subtitle: t("crm.admin.subtitle", "Objects, fields and users"),
      description: t(
        "crm.admin.description",
        "Shape records and fields, and manage who may do what",
      ),
      href: "/admin",
      icon: Settings,
      gradient: "from-[#7C3AED] to-[#A855F7]",
      tone: "quiet",
      shadowColor: "shadow-violet-500/20",
      permissions: [PERMISSIONS.DASHBOARD_ADMIN],
    },
  ];

  // Filter cards by permission AND license. Cards without a licenseFeature
  // always pass the license check (admin panel, foundational modules).
  // Super admins always see everything (useful for debugging license config).
  const visibleCards = navigationCards.filter((card) => {
    const permOk =
      isSuperAdmin ||
      !card.permissions ||
      card.permissions.length === 0 ||
      hasAnyPermission(card.permissions);
    if (!permOk) return false;
    if (!card.licenseFeature) return true;
    if (isSuperAdmin) return true;
    // If license data hasn't loaded yet, show the card to avoid flicker.
    if (!hasLicense) return true;
    return isFeatureLicensed(card.licenseFeature);
  });

  const handleAppLinkClick = async (appLink: ApplicationLink) => {
    // Group cards open the sub-links modal instead of navigating
    if (appLink.children && appLink.children.length > 0) {
      setSubLinksParent(appLink);
      return;
    }

    if (!appLink.url) return;

    if (appLink.sso_enabled) {
      if (!appLink.sso_callback_url) {
        toast.warning(
          `"${appLink.name}" has SSO enabled but no callback URL is configured. Please contact your administrator.`,
        );
        return;
      }
      // Open blank tab immediately (before async call) to avoid popup blockers
      const newTab = window.open("", "_blank");
      try {
        const { data } = await ssoApi.launch(appLink.id);
        if (newTab) {
          newTab.location.href = data.redirect_url;
        }
      } catch {
        newTab?.close();
        window.open(appLink.url, "_blank", "noopener,noreferrer");
      }
    } else {
      window.open(appLink.url, "_blank", "noopener,noreferrer");
    }
  };

  const isArabic = i18n.language.startsWith("ar");

  const getLocalizedApplicationsLinks = (appLink: ApplicationLink) => ({
    name: isArabic ? appLink.name_ar || appLink.name : appLink.name,
    description: isArabic
      ? appLink.description_ar || appLink.description
      : appLink.description,
  });

  return (
    <div className="min-h-[calc(100vh-120px)] flex flex-col">
      {/* Welcome Section */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 bg-linear-to-br from-[hsl(var(--primary))] to-[hsl(var(--accent))] rounded-xl">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-[hsl(var(--foreground))]">
            {t("dashboard.welcome")}, {user?.first_name || user?.username}
          </h1>
        </div>
        <p className="text-[hsl(var(--muted-foreground))] ml-12">
          {t("dashboard.whatToWorkOn")}
        </p>
      </div>

      {/* Navigation Cards Grid - 4 columns on large screens */}
      {visibleCards.length > 0 || applicationLinks.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Internal navigation cards */}
          {visibleCards.map((card) => {
            const solid = card.tone !== "quiet";
            return (
              <Link
                key={card.title}
                to={card.href}
                className={`
                  group relative overflow-hidden rounded-2xl p-5
                  ${
                    solid
                      ? `bg-linear-to-b ${card.gradient} shadow-lg hover:shadow-xl`
                      : "bg-[hsl(var(--card))] border border-[hsl(var(--border))] hover:border-[hsl(var(--primary))]/40 hover:shadow-md"
                  }
                  hover:scale-[1.02]
                  transition-all duration-300 ease-out
                  min-h-[160px] flex flex-col justify-between
                `}
              >
                {/* Background decoration */}
                <div
                  className={`absolute -top-4 -end-4 w-24 h-24 ${
                    solid
                      ? "opacity-10"
                      : "opacity-[0.06] text-[hsl(var(--foreground))]"
                  }`}
                >
                  <card.icon className="w-full h-full" strokeWidth={0.5} />
                </div>

                {/* Content */}
                <div className="relative z-10">
                  <div
                    className={`p-2.5 rounded-xl w-fit mb-3 ${
                      solid
                        ? "bg-white/20 backdrop-blur-sm"
                        : "bg-[hsl(var(--primary))]/10"
                    }`}
                  >
                    <card.icon
                      className={`w-6 h-6 ${solid ? "text-white" : "text-[hsl(var(--primary))]"}`}
                    />
                  </div>
                  <h2
                    className={`text-lg font-bold leading-tight ${
                      solid ? "text-white" : "text-[hsl(var(--foreground))]"
                    }`}
                  >
                    {card.title}
                  </h2>
                  <p
                    className={`text-xs font-medium mt-0.5 ${
                      solid
                        ? "text-white/90"
                        : "text-[hsl(var(--muted-foreground))]"
                    }`}
                  >
                    {card.subtitle}
                  </p>
                </div>

                {/* Arrow indicator */}
                <div className="relative z-10 flex items-center justify-between mt-3">
                  <p
                    className={`text-xs hidden sm:block ${
                      solid
                        ? "text-white/90"
                        : "text-[hsl(var(--muted-foreground))]"
                    }`}
                  >
                    {card.description}
                  </p>
                  <div
                    className={`p-1.5 rounded-lg group-hover:rtl:-translate-x-1 group-hover:ltr:translate-x-1 transition-all ms-auto ${
                      solid
                        ? "bg-white/10 group-hover:bg-white/20"
                        : "bg-[hsl(var(--muted))] group-hover:bg-[hsl(var(--primary))]/10"
                    }`}
                  >
                    <ArrowRight
                      className={`w-4 h-4 rtl:-rotate-180 ${
                        solid
                          ? "text-white"
                          : "text-[hsl(var(--muted-foreground))] group-hover:text-[hsl(var(--primary))]"
                      }`}
                    />
                  </div>
                </div>

                {/* Hover shine — only on the solid cards; a sheen across a
                    plain card surface reads as a rendering fault. */}
                {solid && (
                  <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                    <div className="absolute inset-0 bg-linear-to-r from-transparent via-white/10 to-transparent -skew-x-12 translate-x-[-200%] group-hover:translate-x-[200%] transition-transform duration-1000" />
                  </div>
                )}
              </Link>
            );
          })}

          {/* Application link cards */}
          {applicationLinks.map((appLink) => {
            const AppIcon = getIconComponent(appLink.icon);
            const gradient = getGradientClasses(appLink.color);
            const shadowColor = getShadowColor(appLink.color);
            const hasImage =
              Boolean(appLink.image_url) && !brokenImages.has(appLink.id);
            const localizedAppLink = getLocalizedApplicationsLinks(appLink);
            return (
              <button
                key={appLink.id}
                onClick={() => handleAppLinkClick(appLink)}
                className={`
                  group relative overflow-hidden rounded-2xl p-5
                  bg-linear-to-br ${gradient}
                  shadow-lg ${shadowColor}
                  hover:shadow-xl hover:scale-[1.02]
                  transition-all duration-300 ease-out
                  min-h-[160px] flex flex-col justify-between
                  text-start w-full cursor-pointer
                `}
              >
                {/* Background decoration */}
                <div className="absolute -top-4 -end-4 w-24 h-24 opacity-10">
                  {hasImage ? (
                    <img
                      src={resolveImageUrl(appLink.image_url)}
                      alt=""
                      className="w-full h-full object-contain"
                      onError={() => handleImageError(appLink.id)}
                    />
                  ) : (
                    <AppIcon className="w-full h-full" strokeWidth={0.5} />
                  )}
                </div>

                {/* Group / external-link indicator */}
                <div className="absolute top-3 end-3 p-1 bg-white/20 rounded-md">
                  {appLink.children && appLink.children.length > 0 ? (
                    <Layers className="w-3 h-3 text-white" />
                  ) : (
                    <ExternalLink className="w-3 h-3 text-white" />
                  )}
                </div>

                {/* Content */}
                <div className="relative z-10">
                  <div className="p-2.5 bg-white/20 backdrop-blur-sm rounded-xl w-fit mb-3">
                    {hasImage ? (
                      <img
                        src={resolveImageUrl(appLink.image_url)}
                        alt={appLink.name}
                        className="w-6 h-6 object-contain"
                        onError={() => handleImageError(appLink.id)}
                      />
                    ) : (
                      <AppIcon className="w-6 h-6 text-white" />
                    )}
                  </div>
                  <h2 className="text-lg font-bold text-white leading-tight">
                    {localizedAppLink.name}
                  </h2>
                  {localizedAppLink.description && (
                    <p className="text-white/90 text-xs font-medium mt-0.5 line-clamp-1">
                      {localizedAppLink.description}
                    </p>
                  )}
                </div>

                {/* Arrow indicator */}
                <div className="relative z-10 flex items-center justify-end mt-3">
                  <div className="p-1.5 bg-white/10 rounded-lg group-hover:bg-white/20 group-hover:rtl:-translate-x-1 group-hover:ltr:translate-x-1 transition-all ms-auto">
                    <ArrowRight className="w-4 h-4 text-white rtl:-rotate-180" />
                  </div>
                </div>

                {/* Hover shine effect */}
                <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -skew-x-12 translate-x-[-200%] group-hover:translate-x-[200%] transition-transform duration-1000" />
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="p-4 bg-[hsl(var(--muted))] rounded-full w-fit mx-auto mb-4">
              <Settings className="w-8 h-8 text-[hsl(var(--muted-foreground))]" />
            </div>
            <h3 className="text-lg font-semibold text-[hsl(var(--foreground))] mb-2">
              {t("dashboard.noAccessTitle", "No modules available")}
            </h3>
            <p className="text-[hsl(var(--muted-foreground))]">
              {t(
                "dashboard.noAccessDescription",
                "Contact your administrator to get access to modules.",
              )}
            </p>
          </div>
        </div>
      )}

      {/* System Status Footer */}
      <div className="mt-auto pt-8 flex items-center justify-center gap-3 py-4">
        <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
        <span className="text-sm text-[hsl(var(--muted-foreground))]">
          {t("dashboard.allSystemsOperational")}
        </span>
      </div>

      {/* Sub-links modal — opens when a group card is clicked */}
      <ApplicationLinkSubModal
        parent={subLinksParent}
        onClose={() => setSubLinksParent(null)}
        onLinkClick={handleAppLinkClick}
      />
    </div>
  );
};
