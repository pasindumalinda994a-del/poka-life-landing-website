/**
 * Single source of truth for sections: order, labels, audio, background images,
 * and per-section water canvas look (colors, heading, gradients).
 * Customize section order, copy, and visuals here.
 */

// -----------------------------------------------------------------------------
// Section IDs (used as sectionId for WaterCanvas and getCanvasConfigForSection)
// -----------------------------------------------------------------------------

export type SectionId =
  | "birthOfGold"
  | "restoraion"
  | "peakNight"
  | "neonShift"
  | "flaverHorizon"
  | "purePower";

// -----------------------------------------------------------------------------
// Section list: order, label, audio, background image
// -----------------------------------------------------------------------------

export interface SectionItem {
  id: SectionId;
  /** Display heading / accessible name (e.g. "Birth Of Gold", "Restoration"). */
  label: string;
  /** Optional audio source; when set, plays when section is in view. */
  audioSrc?: string;
  /** Optional background image URL for this section's water canvas. */
  backgroundImage?: string;
}

export const SECTION_LIST: SectionItem[] = [
  {
    id: "birthOfGold",
    label: "Birth Of Gold",
    audioSrc: "/birth-of-gold.mp3",
    backgroundImage: "/images/hero-background.jpeg",
  },
  {
    id: "restoraion",
    label: "Restoration",
    audioSrc: "/restoration.mp3",
  },
  {
    id: "peakNight",
    label: "Peak Night",
    audioSrc: "/peak-night.mp3",
  },
  {
    id: "neonShift",
    label: "Neon Shift",
    audioSrc: "/neon-shift.mp3",
  },
  {
    id: "flaverHorizon",
    label: "Flavor Horizon",
    audioSrc: "/flaver-horizon.mp3",
  },
  {
    id: "purePower",
    label: "Pure Power",
    audioSrc: "/pure-power.mp3",
  },
];

// -----------------------------------------------------------------------------
// Canvas config: base defaults and per-section overrides for WaterCanvas
// -----------------------------------------------------------------------------

export const CANVAS_CONFIG = {
  backgroundColor: 0xf97316,
  headingText: "Birth Of Gold",
  headingTextColor: "#1a1a2e",
  headingFontSizeScale: 0.35,
  headingFontWeight: 600,
  fallbackGradientStops: ["#fb923c", "#f97316", "#ea580c"] as [string, string, string],
  defaultBackgroundImage: undefined as string | undefined,
} as const;

export interface CanvasConfig {
  backgroundColor: number;
  headingText: string;
  headingTextColor: string;
  headingFontSizeScale: number;
  headingFontWeight: number;
  fallbackGradientStops: [string, string, string];
  defaultBackgroundImage: string | undefined;
}

export const SECTION_CANVAS_CONFIGS: Record<SectionId, Partial<CanvasConfig>> = {
  birthOfGold: {
    backgroundColor: 0xf97316,
    headingText: "Birth Of Gold",
    headingTextColor: "#ffffff",
    headingFontSizeScale: 0.35,
    headingFontWeight: 600,
    fallbackGradientStops: ["#fb923c", "#f97316", "#ea580c"],
    defaultBackgroundImage: undefined,
  },
  restoraion: {
    backgroundColor: 0x334155,
    headingText: "Restoration",
    headingTextColor: "#f8fafc",
    headingFontSizeScale: 0.35,
    headingFontWeight: 600,
    fallbackGradientStops: ["#475569", "#334155", "#1e293b"],
    defaultBackgroundImage: undefined,
  },
  peakNight: {
    backgroundColor: 0x1e1b4b,
    headingText: "Peak Night",
    headingTextColor: "#e0e7ff",
    headingFontSizeScale: 0.35,
    headingFontWeight: 600,
    fallbackGradientStops: ["#4c1d95", "#312e81", "#1e1b4b"],
    defaultBackgroundImage: undefined,
  },
  neonShift: {
    backgroundColor: 0x0f172a,
    headingText: "Neon Shift",
    headingTextColor: "#22d3ee",
    headingFontSizeScale: 0.35,
    headingFontWeight: 600,
    fallbackGradientStops: ["#06b6d4", "#0891b2", "#0e7490"],
    defaultBackgroundImage: undefined,
  },
  flaverHorizon: {
    backgroundColor: 0x422006,
    headingText: "Flavor Horizon",
    headingTextColor: "#fef3c7",
    headingFontSizeScale: 0.35,
    headingFontWeight: 600,
    fallbackGradientStops: ["#f59e0b", "#d97706", "#b45309"],
    defaultBackgroundImage: undefined,
  },
  purePower: {
    backgroundColor: 0x450a0a,
    headingText: "Pure Power",
    headingTextColor: "#fecaca",
    headingFontSizeScale: 0.35,
    headingFontWeight: 600,
    fallbackGradientStops: ["#dc2626", "#b91c1c", "#991b1b"],
    defaultBackgroundImage: undefined,
  },
};

/** Merges section overrides with CANVAS_CONFIG. Use this to get full config for a section. */
export function getCanvasConfigForSection(sectionId: SectionId): CanvasConfig {
  const base = CANVAS_CONFIG as unknown as CanvasConfig;
  const overrides = SECTION_CANVAS_CONFIGS[sectionId];
  if (!overrides) return base;
  return {
    backgroundColor: overrides.backgroundColor ?? base.backgroundColor,
    headingText: overrides.headingText ?? base.headingText,
    headingTextColor: overrides.headingTextColor ?? base.headingTextColor,
    headingFontSizeScale: overrides.headingFontSizeScale ?? base.headingFontSizeScale,
    headingFontWeight: overrides.headingFontWeight ?? base.headingFontWeight,
    fallbackGradientStops: (overrides.fallbackGradientStops ?? base.fallbackGradientStops) as [string, string, string],
    defaultBackgroundImage: overrides.defaultBackgroundImage ?? base.defaultBackgroundImage,
  };
}
