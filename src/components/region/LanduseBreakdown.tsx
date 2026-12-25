import type { LandUseStats } from "@/db/schema";
import { formatArea, formatShare } from "@/lib/format";
import { LANDUSE_CATEGORIES } from "@/lib/regionMeta";

/**
 * Flächennutzung als Balken plus Tabelle. Beschreibt entweder viele Regionen
 * (`coverage` nennt dann, für welchen Anteil OSM-Daten vorliegen) oder eine
 * einzelne (`totalArea` ergänzt den nicht zugeordneten Rest als "Sonstiges").
 */
export default function LanduseBreakdown({
    landuse,
    coverage = 1,
    totalArea,
    caption = "Flächennutzung aller Regionen",
    format = formatArea,
}: {
    landuse: LandUseStats;
    coverage?: number;
    totalArea?: number;
    caption?: string;
    format?: (area: number) => string;
}) {
    const entries: { key: string; label: string; color: string; value: number }[] = LANDUSE_CATEGORIES
        .map((entry) => ({ ...entry, value: landuse[entry.key] ?? 0 }))
        .filter((entry) => entry.value > 0)
        .sort((a, b) => b.value - a.value);

    if (totalArea !== undefined) {
        const rest = totalArea - entries.reduce((sum, entry) => sum + entry.value, 0);
        if (rest > 1) entries.push({ key: "other", label: "Sonstiges", color: "#525252", value: rest });
    }

    const total = entries.reduce((sum, entry) => sum + entry.value, 0);

    if (total === 0) {
        return (
            <p className="py-10 text-center text-sm text-neutral-400">
                Die Flächennutzung wurde hier noch nicht ermittelt.
            </p>
        );
    }

    return (
        <div>
            <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-full" aria-hidden>
                {entries.map((entry) => (
                    <div
                        key={entry.key}
                        style={{ flexGrow: entry.value / total, flexBasis: 0, backgroundColor: entry.color }}
                    />
                ))}
            </div>

            <table className="mt-4 w-full text-sm">
                <caption className="sr-only">{caption}</caption>
                <thead className="sr-only">
                    <tr>
                        <th scope="col">Nutzung</th>
                        <th scope="col">Fläche</th>
                        <th scope="col">Anteil</th>
                    </tr>
                </thead>
                <tbody>
                    {entries.map((entry) => (
                        <tr key={entry.key} className="border-t border-white/[0.05] first:border-t-0">
                            <th scope="row" className="py-2 text-left font-normal text-neutral-200">
                                <span className="flex items-center gap-2.5">
                                    <span className="size-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: entry.color }} />
                                    {entry.label}
                                </span>
                            </th>
                            <td className="whitespace-nowrap py-2 text-right tabular-nums text-neutral-400">
                                {format(entry.value)}
                            </td>
                            <td className="w-20 whitespace-nowrap py-2 text-right font-medium tabular-nums text-white">
                                {formatShare(entry.value / total)}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>

            {coverage < 1 && (
                <p className="mt-3 text-xs text-neutral-400">
                    Ermittelt für {formatShare(coverage)} der Regionen.
                </p>
            )}
        </div>
    );
}
