/**
 * The colours the map paints regions with. Kept free of client-only code so
 * server components (e.g. the statistics page) can use the same legend.
 */

/** The four categories the map paints region polygons by. */
export type RegionColorKey = "finished" | "inProgress" | "plot" | "event";

export type RegionColors = Record<RegionColorKey, string>;

/** The palette the map has always used — and the reset target. */
export const DEFAULT_REGION_COLORS: RegionColors = {
    finished: "#22c55e",
    inProgress: "#f97316",
    plot: "#3b82f6",
    event: "#ef4444",
};

export const REGION_COLOR_KEYS = Object.keys(DEFAULT_REGION_COLORS) as RegionColorKey[];
