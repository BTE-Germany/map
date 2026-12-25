"use client";

import { REGION_COLOR_LABELS, REGION_TYPE_LABELS, regionColorKey, type RegionType } from "@/lib/regionMeta";
import type { RegionColorKey } from "@/lib/regionColors";
import useUserSettings from "@/stores/UserSettingsStore";

/**
 * Farbfeld in der Form, in der die Karte Regionen zeichnet: deckende Umrandung,
 * Füllung mit 35 %. Nutzt die Farben aus den Einstellungen, damit Listen und
 * Legenden zur Karte passen, die jemand tatsächlich vor sich sieht.
 */
export function RegionSwatch({ colorKey, className = "size-3" }: { colorKey: RegionColorKey; className?: string }) {
    const color = useUserSettings((state) => state.regionColors[colorKey]);
    return (
        <span
            aria-hidden
            className={`inline-block shrink-0 rounded-[3px] border-[1.5px] ${className}`}
            style={{ borderColor: color, backgroundColor: `${color}59` }}
        />
    );
}

/** "Fertig" bzw. "Im Bau", immer mit Text, nie nur über die Farbe. */
export function RegionStatus({
    type,
    finished,
    className = "",
}: {
    type?: RegionType;
    finished: boolean;
    className?: string;
}) {
    return (
        <span className={`inline-flex items-center gap-2 whitespace-nowrap ${className}`}>
            <RegionSwatch colorKey={regionColorKey({ type, finished })} />
            {finished ? "Fertig" : "Im Bau"}
            {type && type !== "default" && <span className="text-neutral-400">{REGION_TYPE_LABELS[type]}</span>}
        </span>
    );
}

/** Baufortschritt über mehrere Regionen, zugleich die Legende der Karte daneben. */
export function BuildProgress({
    finished,
    total,
    types = [],
}: {
    finished: number;
    total: number;
    types?: Array<{ type: string; count: number }>;
}) {
    const finishedColor = useUserSettings((state) => state.regionColors.finished);
    const inProgressColor = useUserSettings((state) => state.regionColors.inProgress);
    const inProgress = Math.max(0, total - finished);
    const share = total > 0 ? Math.round((finished / total) * 100) : 0;
    const special = types.filter(
        (entry): entry is { type: "plot" | "event"; count: number } =>
            (entry.type === "plot" || entry.type === "event") && entry.count > 0,
    );

    return (
        <div>
            <div className="flex items-baseline justify-between gap-4">
                <p className="text-sm font-medium text-neutral-200">Baufortschritt</p>
                <p className="text-sm tabular-nums text-neutral-400">
                    <span className="font-medium text-white">{share} %</span> der Regionen fertig
                </p>
            </div>
            <div className="mt-3 flex h-2 gap-[2px] overflow-hidden rounded-full bg-white/[0.06]" aria-hidden>
                {finished > 0 && <div style={{ flexGrow: finished, backgroundColor: finishedColor }} />}
                {inProgress > 0 && <div style={{ flexGrow: inProgress, backgroundColor: inProgressColor }} />}
            </div>
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-neutral-300">
                <li className="flex items-center gap-2">
                    <RegionSwatch colorKey="finished" />
                    {REGION_COLOR_LABELS.finished}
                    <span className="tabular-nums text-white">{finished.toLocaleString("de-DE")}</span>
                </li>
                <li className="flex items-center gap-2">
                    <RegionSwatch colorKey="inProgress" />
                    {REGION_COLOR_LABELS.inProgress}
                    <span className="tabular-nums text-white">{inProgress.toLocaleString("de-DE")}</span>
                </li>
                {special.map((entry) => (
                    <li key={entry.type} className="flex items-center gap-2">
                        <RegionSwatch colorKey={entry.type} />
                        davon {REGION_COLOR_LABELS[entry.type]}
                        <span className="tabular-nums text-white">{entry.count.toLocaleString("de-DE")}</span>
                    </li>
                ))}
            </ul>
        </div>
    );
}
