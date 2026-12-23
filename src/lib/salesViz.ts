import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

/**
 * The shared pieces every panel of the sales dashboard is built from: the
 * colour tokens, the number formatting, the card shell with its table view,
 * the tooltip, and the segmented bar.
 *
 * WHY THE COLOURS ARE HEX AND NOT THE APP'S HSL TOKENS: a chart's colours are
 * load-bearing — they have to clear a lightness band, a chroma floor and a
 * contrast ratio against the surface the chart actually sits on, and they are
 * validated as a set. A token someone later retunes for buttons would silently
 * move a chart out of the band it was checked in. The app's own tokens still
 * draw everything around the plot: the card, its border, its text.
 *
 * The ramp is the FoxCRM brand hue (h 12), stepped for each surface and
 * validated with the data-viz ordinal checks — monotone lightness, visible
 * gaps between steps, and the step nearest the surface clearing 2:1 against
 * it (light end #ed9078 at 2.37:1 on white; dark end #aa2d0e at 2.15:1 on the
 * dark card). Five steps is the whole ramp: a sixth lands too close to its
 * neighbour to be read as a different step, which is why a sixth category is
 * folded into "Other" rather than given a colour.
 */
export const SALES_VIZ_STYLE = `
.sales-viz {
  --sv-surface: #ffffff;
  --sv-text: #191919;
  --sv-text-2: #666666;
  --sv-grid: #e7e7e7;
  /* Ordinal ramp, darkest (largest / earliest) to lightest. */
  --sv-1: #7d2208; --sv-2: #b03011; --sv-3: #d93c14; --sv-4: #e66a45; --sv-5: #ed9078;
  /* The ink a label takes when it sits INSIDE that step, by the step's own
     luminance — white reaches 2.4:1 on the lightest step, near-black 8.3:1. */
  --sv-on-1: #ffffff; --sv-on-2: #ffffff; --sv-on-3: #ffffff;
  --sv-on-4: #0b0b0b; --sv-on-5: #0b0b0b;
  /* One solid hue for bars whose categories have no order of their own. */
  --sv-solid: #c62e10;
  --sv-won: #0aac23;
  --sv-lost: #dc3c3d;
}
.dark .sales-viz {
  --sv-surface: #1e293b;
  --sv-text: #efefef;
  --sv-text-2: #9c9c9c;
  --sv-grid: #334155;
  --sv-1: #fbb49f; --sv-2: #f68a6c; --sv-3: #f25b36; --sv-4: #d93f14; --sv-5: #aa2d0e;
  --sv-on-1: #0b0b0b; --sv-on-2: #0b0b0b; --sv-on-3: #0b0b0b;
  --sv-on-4: #ffffff; --sv-on-5: #ffffff;
  --sv-solid: #f25b36;
  --sv-won: #0aac23;
  --sv-lost: #dc3c3d;
}
`;

/** The ordinal ramp, in step order. */
export const RAMP = [
  "var(--sv-1)",
  "var(--sv-2)",
  "var(--sv-3)",
  "var(--sv-4)",
  "var(--sv-5)",
];
export const RAMP_STEPS = RAMP.length;
/** The ink for a label drawn inside the matching ramp step. */
export const RAMP_INK = [
  "var(--sv-on-1)",
  "var(--sv-on-2)",
  "var(--sv-on-3)",
  "var(--sv-on-4)",
  "var(--sv-on-5)",
];
export const SOLID = "var(--sv-solid)";

/** One group of an aggregate: what it is called, and what it is worth. */
export interface SalesSlice {
  key: string;
  label: string;
  /** The metric — a sum of money, or a count when the panel counts. */
  value: number;
  /** How many records are in the group, whatever the metric is. */
  count: number;
}

/**
 * Money, short enough to sit on the end of a bar. Compact notation above
 * 10,000 only: below it the full number is both shorter to read and exact.
 */
export const useCompact = () => {
  const { i18n } = useTranslation();
  const locale = i18n.language === "ar" ? "ar-SA" : "en-US";
  return useCallback(
    (value: number) =>
      Math.abs(value) >= 10000
        ? new Intl.NumberFormat(locale, {
            notation: "compact",
            maximumFractionDigits: 1,
          }).format(value)
        : new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(
            value,
          ),
    [locale],
  );
};

/** The same number in full, for a table cell and a tooltip. */
export const useExact = () => {
  const { i18n } = useTranslation();
  const locale = i18n.language === "ar" ? "ar-SA" : "en-US";
  return useCallback(
    (value: number) =>
      new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value),
    [locale],
  );
};

/** The width an element actually has, for deciding whether a label fits. */
export const useWidth = <T extends HTMLElement>() => {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    ro.observe(el);
    setWidth(el.getBoundingClientRect().width);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
};
