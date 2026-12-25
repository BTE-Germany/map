import { formatAreaShort, formatNumber } from "@/lib/format";
import type { StateStats } from "@/lib/stateStats";

export { formatArea, formatAreaShort, formatNumber, formatRegionCount } from "@/lib/format";

/**
 * Sequenzielle Blau-Rampe für die Heatmap: hell = wenig, dunkel = viel. Ein
 * Farbton, monoton dunkler werdend — kein Regenbogen, damit die Stufen als
 * Größenordnung lesbar bleiben. Die dunkelste Stufe bleibt deutlich über dem
 * Kartenhintergrund, sonst fiele der Spitzenreiter aus der Karte heraus.
 */
export const HEAT_STEPS = ["#9ec5f4", "#6da7ec", "#3987e5", "#256abf", "#184f95", "#0d366b"];

/**
 * Füllung für Bundesländer ganz ohne Regionen — ein neutrales Hellgrau ohne
 * Blaustich, jenseits des hellen Endes der Rampe: null Regionen ist weniger als
 * die unterste Stufe, und die fehlende Sättigung hält es sichtbar außerhalb der
 * Skala. Ein dunkler Ton wäre hier nicht möglich, der läge auf der Rampe beim
 * Maximum.
 */
export const HEAT_EMPTY = "#c9cbcd";

/**
 * Stufe für einen Wert. Die Wurzel staucht den Abstand zum Spitzenreiter —
 * ohne sie läge bei der üblichen Verteilung (ein Land dominiert) alles andere
 * auf der untersten Stufe und die Karte wäre einfarbig.
 */
export function heatIndex(value: number, max: number): number {
    if (value <= 0 || max <= 0) return -1;
    const scaled = Math.sqrt(value / max);
    return Math.min(HEAT_STEPS.length - 1, Math.floor(scaled * HEAT_STEPS.length));
}

export function heatColor(value: number, max: number): string {
    const index = heatIndex(value, max);
    return index < 0 ? HEAT_EMPTY : HEAT_STEPS[index];
}

/**
 * Prozentwerte der Flächendeckung werden schnell winzig — die Nachkommastellen
 * wachsen mit, damit "0,00 %" nicht als "nichts gebaut" missverstanden wird.
 */
export function formatCoverage(percent: number) {
    if (percent <= 0) return "0 %";
    if (percent < 0.0001) return "< 0,0001 %";

    const digits = percent < 0.01 ? 4 : percent < 1 ? 3 : 2;
    return `${percent.toLocaleString("de-DE", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
    })} %`;
}

export type MetricKey = "area" | "buildings" | "regions";

export interface StateMetric {
    key: MetricKey;
    label: string;
    /** Beschriftung der Legende, z. B. "gebaute Fläche". */
    legend: string;
    value: (state: StateStats) => number;
    format: (value: number) => string;
}

export const STATE_METRICS: Record<MetricKey, StateMetric> = {
    area: {
        key: "area",
        label: "Fläche",
        legend: "beanspruchte Fläche",
        value: (s) => s.totalArea,
        format: formatAreaShort,
    },
    buildings: {
        key: "buildings",
        label: "Gebäude",
        legend: "Gebäude",
        value: (s) => s.buildings,
        format: formatNumber,
    },
    regions: {
        key: "regions",
        label: "Regionen",
        legend: "Regionen",
        value: (s) => s.regions,
        format: formatNumber,
    },
};

export const METRIC_ORDER: MetricKey[] = ["area", "buildings", "regions"];
