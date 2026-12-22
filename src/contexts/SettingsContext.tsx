import React, { createContext, useContext, useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { settingsApi } from "../api/settings";
import type { Settings } from "../types";
import { hexToHSL } from "@/lib/utils";
import { publicUrl, resolveBrandingImage } from "../utils/publicUrl";
import { THEME_CONFIG_NAME, parseThemeConfig } from "../api/themeConfig";
import { applyThemeConfig } from "../utils/applyThemeConfig";
import { readableTextOn } from "../utils/color";

// The custom properties the legacy settings colours drive. Listed once so
// the theme-config path clears exactly what this path sets.
const SETTINGS_COLOUR_VARS = [
  "--primary",
  "--primary-foreground",
  "--secondary",
  "--secondary-foreground",
  "--accent",
  "--accent-foreground",
  "--ring",
] as const;

interface SettingsContextType {
  settings: Settings | null;
  isLoading: boolean;
}

const SettingsContext = createContext<SettingsContextType | undefined>(
  undefined,
);

export const SettingsProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const { data, isLoading } = useQuery({
    queryKey: ["settings"],
    queryFn: () => settingsApi.get(),
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: false,
  });

  const settings = data?.data || null;

  // Brand theme (settings.modules.theme); null when no theme is saved, so
  // the legacy settings colours / index.css apply.
  const storedTheme = settings?.modules?.[THEME_CONFIG_NAME];
  const themeConfig = useMemo(
    () => parseThemeConfig(storedTheme),
    [storedTheme],
  );

  useEffect(() => {
    if (!settings) return;

    const root = document.documentElement;

    if (themeConfig) {
      // Inline styles would beat the theme's stylesheet, so drop them.
      for (const v of SETTINGS_COLOUR_VARS) root.style.removeProperty(v);
    } else {
      // Each colour is set with the foreground that reads on it. Without the
      // pair, a dark secondary keeps index.css's near-black --secondary-
      // foreground and a "secondary" button becomes black on navy; the theme
      // config path (applyThemeConfig) has always set them together.
      root.style.setProperty("--primary", hexToHSL(settings.primary_color));
      root.style.setProperty(
        "--primary-foreground",
        hexToHSL(readableTextOn(settings.primary_color)),
      );
      root.style.setProperty("--secondary", hexToHSL(settings.secondary_color));
      root.style.setProperty(
        "--secondary-foreground",
        hexToHSL(readableTextOn(settings.secondary_color)),
      );
      root.style.setProperty("--accent", hexToHSL(settings.accent_color));
      root.style.setProperty(
        "--accent-foreground",
        hexToHSL(readableTextOn(settings.accent_color)),
      );
      root.style.setProperty("--ring", hexToHSL(settings.primary_color));
    }
  }, [settings, themeConfig]);

  useEffect(() => {
    applyThemeConfig(themeConfig);
  }, [themeConfig]);

  // Favicon from settings (uploaded attachment, file name in public/ or full
  // URL); falls back to the bundled favicon when unset.
  const faviconHref =
    resolveBrandingImage(settings, "favicon_url") ?? publicUrl("favicon.svg");
  useEffect(() => {
    let link = document.querySelector<HTMLLinkElement>('link[rel~="icon"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }
    link.removeAttribute("type");
    link.href = faviconHref;
  }, [faviconHref]);

  return (
    <SettingsContext.Provider value={{ settings, isLoading }}>
      {children}
    </SettingsContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return context;
};

// The bundled wordmark's file name, needed in two places below: to fall back
// to it, and to tell it apart from a logo a deployment uploaded.
const BUNDLED_WORDMARK = "foxcrm.png";

/** Shared resolved branding URLs and safe application defaults. */
// eslint-disable-next-line react-refresh/only-export-components
export const useAppBranding = () => {
  const { settings } = useSettings();
  const configuredWordmark = resolveBrandingImage(settings, "logo_url");
  return {
    settings,
    // FoxCRM ships two marks: the full wordmark where there is horizontal
    // room, and the fox head alone for collapsed sidebars and favicons, where
    // a wordmark would either overflow or be unreadable. Both are still
    // overridden by whatever a deployment uploads in branding settings.
    mainLogo: configuredWordmark ?? publicUrl(BUNDLED_WORDMARK),
    // The same wordmark for a dark background. Its "FOX" is the brand navy,
    // which on the dark sign-in panel is all but invisible, so the bundled
    // mark has a variant with those letters in white. A wordmark a deployment
    // uploaded is theirs and is used as it is: we have no light version of it
    // and recolouring someone's logo is not ours to do.
    mainLogoOnDark:
      configuredWordmark && !configuredWordmark.endsWith(BUNDLED_WORDMARK)
        ? configuredWordmark
        : publicUrl("foxcrm-light.png"),
    smallLogo:
      resolveBrandingImage(settings, "logo_small_url") ??
      publicUrl("foxcrm-mark.png"),
    favicon: resolveBrandingImage(settings, "favicon_url"),
    logoAlt: settings?.logo_alt_text || settings?.app_name || "FoxCRM",
  };
};
