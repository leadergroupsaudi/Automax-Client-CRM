import { useState } from "react";
import { useAppBranding } from "@/contexts/SettingsContext";
import { publicUrl } from "@/utils/publicUrl";

// Shown only when the configured image fails to load. The fox head rather
// than a wordmark: it is square, so it survives both the nav and a sidebar.
const FALLBACK_LOGO = publicUrl("foxcrm-mark.png");

interface BrandLogoProps {
  /** "small" = compact nav/sidebar logo, "main" = full logo. */
  variant?: "small" | "main";
  /** Set on a dark background, so the wordmark's navy letters turn white. */
  onDark?: boolean;
  className?: string;
}

/**
 * The application logo from branding settings (uploaded attachment or URL),
 * with the configured alt text. Falls back to the bundled logo when unset or
 * when the configured image fails to load.
 */
export function BrandLogo({
  variant = "small",
  onDark = false,
  className,
}: BrandLogoProps) {
  const { mainLogo, mainLogoOnDark, smallLogo, logoAlt } = useAppBranding();
  const src =
    variant === "main" ? (onDark ? mainLogoOnDark : mainLogo) : smallLogo;
  // Remember which URL failed, so a new URL (e.g. after an upload) gets a
  // fresh chance to load without resetting state in an effect.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  return (
    <img
      src={failedSrc === src ? FALLBACK_LOGO : src}
      alt={logoAlt}
      className={className}
      onError={() => {
        if (src !== FALLBACK_LOGO) setFailedSrc(src);
      }}
    />
  );
}
