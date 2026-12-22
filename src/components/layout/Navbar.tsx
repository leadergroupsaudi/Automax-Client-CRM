import React, { useState, useRef, useEffect } from "react";
import { BrandLogo } from "@/components/common/BrandLogo";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  LogOut,
  User,
  Settings,
  Shield,
  ChevronDown,
  Menu,
  X,
  LayoutDashboard,
  Languages,
  UserPlus,
  Building2,
  Users,
  Handshake,
  KanbanSquare,
  CheckSquare,
} from "lucide-react";
import { useAuthStore } from "../../stores/authStore";
import { authApi } from "../../api/auth";
import { setLoggingOut } from "../../api/client";
import {
  setLanguage,
  getCurrentLanguage,
  supportedLanguages,
} from "../../i18n";
import ThemeToggle from "../common/ThemeToggle";
import usePermissions from "@/hooks/usePermissions";
import { SoftphoneButton } from "../sip/SoftphoneButton";
import { NotificationBell } from "../common/NotificationBell";

export const Navbar: React.FC = () => {
  const { t } = useTranslation();
  const { user, isAuthenticated, logout } = useAuthStore();
  const { hasAnyPermission, isSuperAdmin } = usePermissions();
  const navigate = useNavigate();
  const location = useLocation();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isLangOpen, setIsLangOpen] = useState(false);
  const [currentLang, setCurrentLang] = useState(getCurrentLanguage());
  const profileRef = useRef<HTMLDivElement>(null);
  const langRef = useRef<HTMLDivElement>(null);

  const handleLanguageChange = async (langCode: string) => {
    if (langCode === currentLang) {
      setIsLangOpen(false);
      return;
    }
    await setLanguage(langCode);
    setCurrentLang(langCode);
    setIsLangOpen(false);
  };

  const handleLogout = async () => {
    // Set flag to prevent 401 interceptor from running during logout
    setLoggingOut(true);

    try {
      // Call logout API FIRST while token is still in localStorage
      await authApi.logout();
    } catch {
      // Continue with logout even if API call fails
    } finally {
      // Clear auth state after API call
      logout();
      setLoggingOut(false);
    }

    navigate("/login");
  };

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target as Node)
      ) {
        setIsProfileOpen(false);
      }
      if (langRef.current && !langRef.current.contains(event.target as Node)) {
        setIsLangOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // The CRM's objects, in the order a salesperson meets them: a lead becomes
  // an account and a contact, which carry a deal, which is worked through
  // tasks. Each points at /platform/:typeKey, the engine's register for one
  // seeded record type — see internal/database/seed_crm.go for the keys.
  const navLinks = [
    { href: "/dashboard", label: t("nav.dashboard"), icon: LayoutDashboard },
    {
      href: "/platform/crm_lead",
      label: t("crm.leads.title", "Leads"),
      icon: UserPlus,
    },
    {
      href: "/platform/crm_account",
      label: t("crm.accounts.title", "Accounts"),
      icon: Building2,
    },
    {
      href: "/platform/crm_contact",
      label: t("crm.contacts.title", "Contacts"),
      icon: Users,
    },
    {
      href: "/platform/crm_opportunity",
      label: t("crm.opportunities.title", "Opportunities"),
      icon: Handshake,
    },
    {
      href: "/platform/crm_opportunity/pipeline",
      label: t("crm.pipeline.title", "Pipeline"),
      icon: KanbanSquare,
    },
    {
      href: "/platform/crm_task",
      label: t("crm.tasks.title", "Tasks"),
      icon: CheckSquare,
    },
  ];

  // The most specific match wins. /platform/crm_opportunity is a prefix of
  // /platform/crm_opportunity/pipeline, so a plain prefix test lights up both
  // Opportunities and Pipeline at once and neither looks like the page you
  // are on.
  const activeHref = navLinks
    .map((link) => link.href)
    .filter(
      (href) =>
        location.pathname === href || location.pathname.startsWith(href + "/"),
    )
    .sort((a, b) => b.length - a.length)[0];

  const isActive = (path: string) => path === activeHref;

  return (
    <nav className="bg-white dark:bg-sidebar border-b border-gray-100 dark:border-white/5 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 gap-2">
          {/* Logo & Navigation */}
          <div className="flex min-w-0 items-center">
            {/* Logo */}
            {/* The fox mark, not the wordmark. At h-8 the wordmark is ~174px
                wide, and with six object labels — longer still in Arabic —
                that pushes the nav into the icons on a 1440px screen. The
                square mark costs ~32px and is just as recognisable; the
                wordmark is the main logo and appears where there is room.
                shrink-0 because a flex item shrinks by default, which would
                squash the mark out of its aspect ratio instead of wrapping.
                me-6 is logical, so the spacing flips under RTL. */}
            <Link to="/" className="flex shrink-0 items-center gap-2 me-6">
              <BrandLogo className="h-8 w-auto shrink-0" />
            </Link>

            {/* Desktop Navigation */}
            <div className="hidden min-w-0 md:flex items-center space-x-1 overflow-hidden">
              {isAuthenticated &&
                navLinks.map((link) => (
                  <Link
                    key={link.href}
                    to={link.href}
                    title={link.label}
                    aria-label={link.label}
                    className={`
                    flex shrink-0 items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-all
                    ${
                      isActive(link.href)
                        ? "bg-primary/10 text-primary"
                        : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                    }
                  `}
                  >
                    <link.icon className="w-4 h-4 shrink-0" />
                    <span>{link.label}</span>
                  </Link>
                ))}
            </div>
          </div>

          {/* Right Side */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            {isAuthenticated ? (
              <>
                {/* Search (Desktop) - Commented out for now
                <button className="hidden xl:flex items-center gap-2 px-4 py-2 bg-gray-50 hover:bg-gray-100 rounded-xl text-sm text-gray-500 transition-colors w-64 focus:outline-none focus:ring-0">
                  <Search className="w-4 h-4" />
                  <span>{t('nav.searchPlaceholder')}</span>
                  <kbd className="ml-auto bg-white px-2 py-0.5 rounded text-xs text-gray-400 border border-gray-200">
                    /
                  </kbd>
                </button>
                */}

                {/* Language Switcher */}
                <div className="relative" ref={langRef}>
                  <button
                    onClick={() => setIsLangOpen(!isLangOpen)}
                    className="flex items-center gap-1.5 p-2 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-xl transition-colors focus:outline-none focus:ring-0"
                    title={t("settings.language")}
                  >
                    <Languages className="w-5 h-5" />
                    <span className="text-xs font-medium uppercase">
                      {currentLang}
                    </span>
                  </button>

                  {isLangOpen && (
                    <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-gray-100 py-2 animate-scale-in origin-top-right">
                      <div className="px-3 py-2 border-b border-gray-100">
                        <p className="text-xs font-medium text-gray-500 uppercase">
                          {t("settings.selectLanguage")}
                        </p>
                      </div>
                      {supportedLanguages.map((lang) => (
                        <button
                          key={lang.code}
                          onClick={() => handleLanguageChange(lang.code)}
                          className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm transition-colors focus:outline-none focus:ring-0 ${
                            currentLang === lang.code
                              ? "bg-primary/5 text-primary"
                              : "text-gray-700 hover:bg-gray-50"
                          }`}
                        >
                          <span className="text-lg">
                            {lang.code === "en" ? "🇺🇸" : "🇸🇦"}
                          </span>
                          <div className="text-left">
                            <p className="font-medium">{lang.nativeName}</p>
                            <p className="text-xs text-gray-500">{lang.name}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Sip */}
                {(isSuperAdmin || hasAnyPermission(["dashboard:ccm"])) && (
                  <SoftphoneButton />
                )}

                {/* Notifications */}
                <NotificationBell />

                <ThemeToggle />

                <div className="hidden sm:block w-px h-8 bg-slate-200 dark:bg-muted" />

                {/* Profile Dropdown */}
                <div className="relative" ref={profileRef}>
                  <button
                    onClick={() => setIsProfileOpen(!isProfileOpen)}
                    className="flex items-center gap-3 p-1.5 pr-3 hover:bg-gray-50 rounded-xl transition-colors cursor-pointer group"
                  >
                    {user?.avatar ? (
                      <img
                        src={user.avatar}
                        alt={user.username}
                        className="w-8 h-8 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-lg bg-linear-to-br from-primary to-accent flex items-center justify-center">
                        <span className="text-white text-sm font-medium">
                          {user?.first_name?.[0] || user?.username?.[0] || "U"}
                        </span>
                      </div>
                    )}
                    {/* Six destinations and a row of controls do not fit a
                        1280px container: the nav used to run under the
                        language and bell icons. The signed-in name is what
                        stands down, because the avatar beside it and the menu
                        under it both already say who you are — a destination
                        label says something nothing else does. */}
                    <div className="hidden 2xl:block text-left">
                      <p className="text-sm font-medium group-hover:text-gray-900 leading-tight">
                        {user?.first_name || user?.username}
                      </p>
                      <p className="text-xs text-gray-500 leading-tight">
                        {user?.is_super_admin
                          ? "Administrator"
                          : user?.roles?.[0]?.name || "User"}
                      </p>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-gray-400 transition-transform ${isProfileOpen ? "rotate-180" : ""}`}
                    />
                  </button>

                  {/* Dropdown Menu */}
                  {isProfileOpen && (
                    <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-gray-100 py-2 animate-scale-in origin-top-right">
                      {/* User Info */}
                      <div className="px-4 py-3 border-b border-gray-100">
                        <p className="text-sm font-medium text-gray-900">
                          {user?.email}
                        </p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {user?.is_super_admin
                            ? "Super Administrator"
                            : user?.roles?.map((r) => r.name).join(", ") ||
                              "User"}
                        </p>
                      </div>

                      {/* Menu Items */}
                      <div className="py-2">
                        <Link
                          to="/profile"
                          onClick={() => setIsProfileOpen(false)}
                          className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                        >
                          <User className="w-4 h-4 text-gray-400" />
                          {t("nav.viewProfile")}
                        </Link>
                        <Link
                          to="/settings"
                          onClick={() => setIsProfileOpen(false)}
                          className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                        >
                          <Settings className="w-4 h-4 text-gray-400" />
                          {t("nav.settings")}
                        </Link>
                        {(hasAnyPermission(["dashboard:admin"]) ||
                          user?.is_super_admin) && (
                          <Link
                            to="/admin"
                            onClick={() => setIsProfileOpen(false)}
                            className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                          >
                            <Shield className="w-4 h-4" />
                            {t("nav.admin")}
                          </Link>
                        )}
                      </div>

                      {/* Logout */}
                      <div className="border-t border-gray-100 pt-2">
                        <button
                          onClick={() => {
                            setIsProfileOpen(false);
                            handleLogout();
                          }}
                          className="flex items-center gap-3 w-full px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors"
                        >
                          <LogOut className="w-4 h-4" />
                          {t("auth.logout")}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Mobile Menu Button */}
                <button
                  onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                  className="md:hidden p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-50 rounded-xl transition-colors"
                >
                  {isMobileMenuOpen ? (
                    <X className="w-5 h-5" />
                  ) : (
                    <Menu className="w-5 h-5" />
                  )}
                </button>
              </>
            ) : (
              <div className="flex items-center gap-3">
                <Link
                  to="/login"
                  className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900 transition-colors"
                >
                  {t("auth.signIn")}
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 rounded-xl shadow-lg shadow-blue-500/25 transition-all"
                >
                  {t("auth.signUp")}
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {isAuthenticated && isMobileMenuOpen && (
        <div className="md:hidden border-t border-gray-100 bg-white animate-fade-in-down">
          <div className="px-4 py-4 space-y-2">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                to={link.href}
                onClick={() => setIsMobileMenuOpen(false)}
                className={`
                  flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all
                  ${
                    isActive(link.href)
                      ? "bg-blue-50 text-blue-600"
                      : "text-gray-600 hover:bg-gray-50"
                  }
                `}
              >
                <link.icon className="w-5 h-5" />
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </nav>
  );
};
