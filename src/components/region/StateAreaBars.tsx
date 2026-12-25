import { formatArea, formatNumber } from "@/lib/format";
import { stateCodeToName } from "@/lib/federalStates";

/** Fläche je Bundesland, längster Balken zuerst. */
export default function StateAreaBars({
    states,
    limit = 8,
}: {
    states: Array<{ state: string; count: number; area: number }>;
    limit?: number;
}) {
    const sorted = [...states].sort((a, b) => b.area - a.area);
    const shown = sorted.slice(0, limit);
    const rest = sorted.slice(limit);
    const max = shown[0]?.area || 1;

    if (shown.length === 0) {
        return <p className="py-10 text-center text-sm text-neutral-400">Noch keine Regionen.</p>;
    }

    return (
        <>
            <ul className="space-y-4">
                {shown.map((entry) => (
                    <li key={entry.state}>
                        <div className="flex items-baseline justify-between gap-4 text-sm">
                            <span className="min-w-0 truncate text-neutral-200">{stateCodeToName(entry.state) || "Unbekannt"}</span>
                            <span className="shrink-0 tabular-nums text-neutral-400">
                                <span className="font-medium text-white">{formatArea(entry.area)}</span>
                                {" · "}
                                {formatNumber(entry.count)} {entry.count === 1 ? "Region" : "Regionen"}
                            </span>
                        </div>
                        <div aria-hidden className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                            <div
                                className="h-full rounded-full bg-[#3987e5]"
                                style={{ width: `${Math.max(1, (entry.area / max) * 100)}%` }}
                            />
                        </div>
                    </li>
                ))}
            </ul>
            {rest.length > 0 && (
                <p className="mt-4 text-sm text-neutral-400">
                    Dazu {rest.length} weitere mit zusammen {formatArea(rest.reduce((sum, s) => sum + s.area, 0))}.
                </p>
            )}
        </>
    );
}
