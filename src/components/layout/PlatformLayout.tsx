import React, { useState, useRef, useEffect, useMemo } from "react";
import { BrandLogo } from "@/components/common/BrandLogo";
import { Outlet, NavLink, Navigate, useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ChevronLeft,
  LogOut,
  Home,
  Menu,
  X,
  ChevronDown,
  Sparkles,
  Briefcase,
  UserCircle,
  Languages,
  Layers,
  LineChart,
  KanbanSquare,
  ChartColumnBig,
} from "lucide-react";
import { useAuthStore } from "../../stores/authStore";
import { authApi } from "../../api/auth";
import { setLoggingOut } from "../../api/client";
import {
  setLanguage,
  getCurrentLanguage,
  supportedLanguages,
} from "../../i18n";
import { usePermissions } from "../../hooks/usePermissions";
import { useLicense, useLicenseInfo } from "../../hooks/useLicense";
import { useEoRecordTypes } from "../../hooks/useEoRecords";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import ThemeToggle from "../common/ThemeToggle";
import { NotificationBell } from "../common/NotificationBell";

/**
 * The record type the pipeline board reads. The board is written for any type
 * with a state workflow; the sidebar links the one the CRM sells from.
 */
const PIPELINE_TYPE_KEY = "crm_opportunity";

/**
 * Shell for the record platform module, modelled on GoalLayout.
 *
 * It also carries the module's LICENCE guard. There is no license-aware route
 * component in this app — isFeatureLicensed is consulted only by DashboardPage
 * and AdminLayout — so without the check below a user holding `platform:view` but no
 * `platform_engine` licence could deep-link to /platform and sit in front of a shell
 * whose every API call 403s. The check waits for `hasLicense` so it cannot
 * bounce a legitimate user during the licence store's first load.
 */
export const PlatformLayout: React.FC = () => {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [isLangOpen, setIsLangOpen] = useState(false);
  const [currentLang, setCurrentLang] = useState(getCurrentLanguage());
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const langRef = useRef<HTMLDivElement>(null);
  const { canEoRecordType, isSuperAdmin } = usePermissions();
  // AdminProtectedRoute does NOT bootstrap the licence store — only
  // ProtectedRoute does, and that wraps /dashboard, /profile and /settings
  // alone. A deep link straight to /platform would therefore reach the guard below
  // with hasLicense === false forever, and the guard would never fire. Fetch
  // it here; react-query dedupes against the dashboard's own call.
  useLicenseInfo();
  const { isFeatureLicensed, hasLicense } = useLicense();
  const localize = useLocalizedField();

  const typesQuery = useEoRecordTypes();

  /**
   * The registers this user can ACTUALLY READ, not the ones the catalogue
   * lists.
   *
   * GET /admin/platform-record-types is NOT filtered per caller: it answers with
   * every concrete type in the deployment. The register's rows are filtered
   * (repository.applyPlatformRecordTypePermissions), so a type the caller holds no
   * platform:<key>:view on yields an empty list rather than a refusal — which, if
   * it were linked here, would read as "this register is empty" instead of
   * "this register is not yours". Deriving the nav from canEoRecordType is
   * what keeps the two statements apart.
   */
  const navTypes = useMemo(
    () =>
      (typesQuery.data?.data ?? [])
        .filter((rt) => !rt.is_abstract && rt.is_active)
        .filter((rt) => canEoRecordType(rt.key, "view"))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [typesQuery.data, canEoRecordType],
  );

  /**
   * The board reads one named type, so its entry answers to that type the
   * way every register entry answers to its own: shown when the deployment
   * carries the type and the caller may view it. A deployment without
   * opportunities, or a caller without them, is not offered a door to an
   * empty room.
   */
  const canSeePipeline = useMemo(
    () => navTypes.some((rt) => rt.key === PIPELINE_TYPE_KEY),
    [navTypes],
  );

  /**
   * Nothing to show, and the catalogue has answered. Distinguished from "still
   * loading" so the sidebar does not accuse a legitimate user of holding no
   * registers for the length of one request.
   */
  const noRegisters = !typesQuery.isLoading && navTypes.length === 0;

  const handleLanguageChange = async (langCode: string) => {
    if (langCode === currentLang) {
      setIsLangOpen(false);
      return;
    }
    await setLanguage(langCode);
    setCurrentLang(langCode);
    setIsLangOpen(false);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (langRef.current && !langRef.current.contains(event.target as Node)) {
        setIsLangOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    setLoggingOut(true);
    logout();
    try {
      await authApi.logout();
    } catch {
      // Continue with logout even if the API call fails.
    } finally {
      setLoggingOut(false);
    }
    navigate("/login");
  };

  const navLinkClass = (isActive: boolean) =>
    `group relative flex items-center ${collapsed ? "justify-center" : ""} px-3 py-2.5 rounded-xl transition-all duration-200 ${
      isActive
        ? "bg-linear-to-r rtl:bg-linear-to-l from-primary to-accent text-white shadow-lg shadow-primary/20"
        : "text-slate-400 hover:text-white hover:bg-white/5"
    }`;

  const navItem = (
    to: string,
    label: string,
    Icon: React.ElementType,
    end = false,
  ) => (
    <NavLink
      key={to}
      to={to}
      end={end}
      onClick={() => setMobileMenuOpen(false)}
      className={({ isActive }) => navLinkClass(isActive)}
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-white rounded-e-full" />
          )}
          <Icon size={20} className="flex-shrink-0" />
          {!collapsed && (
            <span className="ms-3 font-medium text-sm truncate">{label}</span>
          )}
        </>
      )}
    </NavLink>
  );

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div
        className={`h-[70px] flex items-center ${collapsed ? "justify-center px-2" : "px-5"} border-b border-white/5`}
      >
        <BrandLogo className={collapsed ? "h-8 w-auto" : "h-10 w-auto"} />
      </div>

      <button
        onClick={() => setCollapsed(!collapsed)}
        className={`hidden lg:flex absolute top-[75px] ${collapsed ? "start-[60px]" : "start-[248px]"} z-50 w-6 h-6 bg-slate-800 border border-slate-700 rounded-full items-center justify-center text-slate-400 hover:text-white hover:bg-slate-700 transition-all shadow-lg`}
      >
        <ChevronLeft
          className={`w-3.5 h-3.5 transition-transform ${collapsed ? "rotate-180 rtl:rotate-180" : "rtl:-rotate-180"}`}
        />
      </button>

      <nav className="flex-1 py-6 px-3 overflow-y-auto">
        {!collapsed && (
          <p className="px-3 mb-3 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
            {t("platform.nav.section", "Sales")}
          </p>
        )}
        <div className="space-y-1">
          {navItem(
            "/platform/my-assigned",
            t("platform.nav.myAssigned", "My assigned"),
            UserCircle,
          )}
          {navItem(
            "/platform/records",
            t("platform.nav.allRecords", "All records"),
            Layers,
            true,
          )}
          {navItem(
            "/platform/executive-tracker",
            t("platform.nav.executiveTracker", "Follow-ups"),
            LineChart,
            true,
          )}
          {/* The board belongs with the other VIEWS, not with the registers
              below: it answers "where is the work" over one record type, the
              way "My assigned" answers it over one person. Without an entry
              here the only way back to it from inside the platform was the
              dashboard or a typed URL. */}
          {canSeePipeline &&
            navItem(
              `/platform/${PIPELINE_TYPE_KEY}/pipeline`,
              t("crm.pipeline.title", "Pipeline"),
              KanbanSquare,
              true,
            )}
          {canSeePipeline &&
            navItem(
              "/platform/sales-dashboard",
              t("crm.salesDashboard.title", "Sales dashboard"),
              ChartColumnBig,
              true,
            )}
        </div>

        {(navTypes.length > 0 || noRegisters) && (
          <>
            {!collapsed && (
              <p className="px-3 mt-6 mb-3 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                {t("platform.nav.recordTypes", "Records")}
              </p>
            )}
            <div className="space-y-1 mt-2">
              {navTypes.map((rt) =>
                navItem(
                  `/platform/${rt.key}`,
                  localize(rt as unknown as Record<string, unknown>, "name") ||
                    rt.name,
                  Briefcase,
                  true,
                ),
              )}
              {noRegisters && !collapsed && (
                <p className="px-3 py-2 text-xs text-slate-500 leading-relaxed">
                  {t(
                    "platform.nav.noRegisters",
                    "No registers have been granted to you. Ask an administrator for access to a record type.",
                  )}
                </p>
              )}
            </div>
          </>
        )}
      </nav>
    </div>
  );

  // Licence guard — see the component doc comment.
  if (hasLicense && !isSuperAdmin && !isFeatureLicensed("platform_engine")) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="flex h-screen bg-background">
      {/* Desktop sidebar */}
      <aside
        className={`${collapsed ? "w-[72px]" : "w-[264px]"} bg-sidebar transition-all duration-300 flex-col hidden lg:flex relative overflow-y-auto`}
      >
        <SidebarContent />
      </aside>

      {/* Mobile overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Mobile sidebar */}
      <aside
        className={`fixed inset-y-0 start-0 w-[264px] bg-slate-900 z-50 transform transition-transform duration-300 lg:hidden overflow-y-auto ${mobileMenuOpen ? "translate-x-0" : "ltr:-translate-x-full rtl:translate-x-full"}`}
      >
        <button
          onClick={() => setMobileMenuOpen(false)}
          className="absolute top-4 end-4 p-2 text-slate-400 hover:text-white"
        >
          <X size={20} />
        </button>
        <SidebarContent />
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="h-[70px] bg-white dark:bg-sidebar border-b border-slate-200/80 dark:border-white/5 flex items-center justify-between px-4 lg:px-8 sticky top-0 z-30 shadow-sm">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="p-2.5 hover:bg-slate-100 dark:hover:bg-white/5 rounded-xl lg:hidden transition-colors"
            >
              <Menu className="w-5 h-5 text-slate-600 dark:text-slate-300" />
            </button>
            <Link
              to="/dashboard"
              aria-label={t("workflows.backToHome")}
              title={t("workflows.backToHome")}
              data-testid="platform-back-home"
              className="flex items-center gap-2 p-2.5 sm:px-3 sm:py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
            >
              <Home className="w-5 h-5 sm:w-4 sm:h-4 flex-shrink-0" />
              <span className="hidden sm:inline">
                {t("workflows.backToHome")}
              </span>
            </Link>
            <Link
              to="/platform/records"
              className="hidden sm:flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200"
            >
              <Briefcase className="w-4 h-4" />
              {t("platform.nav.section", "Sales")}
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Language */}
            <div className="relative" ref={langRef}>
              <button
                onClick={() => setIsLangOpen(!isLangOpen)}
                className="flex items-center gap-1.5 p-2 text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 rounded-xl transition-colors"
              >
                <Languages className="w-5 h-5" />
                <span className="text-xs font-medium uppercase">
                  {currentLang}
                </span>
              </button>
              {isLangOpen && (
                <div className="absolute ltr:right-0 rtl:left-0 mt-2 w-48 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 py-2 z-50">
                  {supportedLanguages.map((lang) => (
                    <button
                      key={lang.code}
                      onClick={() => handleLanguageChange(lang.code)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm transition-colors ${
                        currentLang === lang.code
                          ? "bg-primary/10/20 text-primary"
                          : "text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/60"
                      }`}
                    >
                      <div className="text-start">
                        <p className="font-medium">{lang.nativeName}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {lang.name}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <NotificationBell />
            <ThemeToggle />

            <div className="hidden sm:block w-px h-8 bg-slate-200 dark:bg-muted" />

            {/* User menu */}
            <div className="relative">
              <button
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="flex items-center gap-3 p-1.5 pe-3 hover:bg-slate-50 dark:hover:bg-white/5 rounded-xl transition-colors cursor-pointer group"
              >
                {user?.avatar ? (
                  <img
                    src={user.avatar}
                    alt={user.username}
                    className="w-9 h-9 rounded-xl object-cover"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-xl bg-linear-to-br from-primary to-accent flex items-center justify-center">
                    <span className="text-white text-sm font-bold">
                      {user?.first_name?.[0] || user?.username?.[0] || "U"}
                    </span>
                  </div>
                )}
                <div className="hidden sm:block text-start">
                  <p className="text-sm font-semibold leading-tight text-slate-800 dark:text-slate-100">
                    {user?.first_name || user?.username}
                  </p>
                  <p className="text-xs text-slate-400 leading-tight flex items-center gap-1">
                    {user?.is_super_admin && (
                      <Sparkles className="w-3 h-3 text-amber-500" />
                    )}
                    {user?.is_super_admin
                      ? t("profile.superAdmin")
                      : user?.roles?.[0]?.name || t("sidebar.user")}
                  </p>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform ${userMenuOpen ? "rotate-180" : ""}`}
                />
              </button>

              {userMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setUserMenuOpen(false)}
                  />
                  <div className="absolute ltr:right-0 rtl:left-0 mt-2 w-56 bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 py-2 z-50">
                    <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-700">
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                        {user?.email}
                      </p>
                    </div>
                    <div className="py-2">
                      <NavLink
                        to="/dashboard"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/60 transition-colors"
                      >
                        <Home className="w-4 h-4" />
                        {t("workflows.backToHome")}
                      </NavLink>
                    </div>
                    <div className="border-t border-slate-100 dark:border-slate-700 pt-2">
                      <button
                        onClick={() => {
                          setUserMenuOpen(false);
                          handleLogout();
                        }}
                        className="flex items-center gap-3 w-full px-4 py-2.5 text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        {t("workflows.signOut")}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto bg-background">
          <div className="p-4 lg:p-8">
            <div className="max-w-7xl mx-auto">
              <Outlet />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default PlatformLayout;
