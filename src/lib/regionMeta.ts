import type { LandUseStats } from "@/db/schema";
import { stateCodeToName } from "@/lib/federalStates";
import type { RegionColorKey } from "@/lib/regionColors";

export type RegionType = "default" | "plot" | "event";

export const REGION_TYPE_LABELS: Record<RegionType, string> = {
    default: "Standard",
    plot: "Plot",
    event: "Event",
};

export const REGION_COLOR_LABELS: Record<RegionColorKey, string> = {
    finished: "Fertig",
    inProgress: "Im Bau",
    plot: "Plot",
    event: "Event",
};

/** Dieselbe Reihenfolge wie die Farbregel der Karte: Typ schlägt Status. */
export function regionColorKey(region: { type?: string | null; finished: boolean }): RegionColorKey {
    if (region.type === "event") return "event";
    if (region.type === "plot") return "plot";
    return region.finished ? "finished" : "inProgress";
}

/** Gedämpfte OSM-Töne, bewusst abseits der Statusfarben der Regionen. */
export const LANDUSE_CATEGORIES: { key: keyof LandUseStats; label: string; color: string }[] = [
    { key: "residential", label: "Wohngebiet", color: "#c4b5b5" },
    { key: "forest", label: "Wald", color: "#5d8f68" },
    { key: "farmland", label: "Landwirtschaft", color: "#c9b46a" },
    { key: "water", label: "Wasser", color: "#6a9bd8" },
    { key: "industrial", label: "Gewerbe", color: "#b08ab0" },
    { key: "park", label: "Park", color: "#9cc79c" },
];

/** Link zur Stadtseite, oder `null`, wenn Stadt oder Land fehlen. */
export function cityHref(state: string | null | undefined, city: string | null | undefined) {
    if (!state?.trim() || !city?.trim()) return null;
    return `/city/${encodeURIComponent(state)}/${encodeURIComponent(city)}`;
}

/** "Köln, Nordrhein-Westfalen"; bei Stadtstaaten nur einmal "Hamburg". */
export function placeLabel(city: string | null | undefined, state: string | null | undefined) {
    return [...new Set([city?.trim(), state ? stateCodeToName(state) : null].filter(Boolean))].join(", ");
}
