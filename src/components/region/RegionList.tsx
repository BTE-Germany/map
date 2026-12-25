"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Search } from "lucide-react";

import SegmentedControl from "@/components/common/SegmentedControl";
import { RegionSwatch } from "@/components/region/RegionStatus";
import { formatArea, formatDateShort, formatNumber, formatRegionCount } from "@/lib/format";
import { REGION_TYPE_LABELS, regionColorKey, type RegionType } from "@/lib/regionMeta";
import { cn } from "@/lib/utils";

export interface RegionListItem {
    id: string;
    address: string;
    /** Weglassen, wenn alle Regionen der Liste in derselben Stadt liegen. */
    place?: string;
    area: number;
    buildings: number;
    points?: number;
    finished: boolean;
    type: RegionType;
    /** Verhältnis der Person zur Region, nur auf Builderprofilen gesetzt. */
    role?: "creator" | "builder";
    date: string | null;
}

type StatusFilter = "all" | "finished" | "open";
type SortKey = "name" | "area" | "buildings" | "points" | "date";
type Sort = { key: SortKey; descending: boolean };

/**
 * Wie viele Regionen zunächst zu sehen sind. Große Städte kommen auf dreistellige
 * Zahlen — alle auf einmal zu rendern macht die Seite lang und langsam, ohne dass
 * jemand so weit scrollt.
 */
const BATCH = 25;
/** Darunter ist die Liste mit einem Blick erfasst, Suchen und Filtern stört nur. */
const TOOLBAR_FROM = 6;

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60";

const regionName = (region: RegionListItem) => region.address || region.place || "Region ohne Adresse";

function compare(a: RegionListItem, b: RegionListItem, key: SortKey) {
    if (key === "name") return regionName(a).localeCompare(regionName(b), "de-DE", { numeric: true });
    if (key === "date") return (a.date ?? "").localeCompare(b.date ?? "");
    return (a[key] ?? 0) - (b[key] ?? 0);
}

/** Die eine Regionsliste für Stadt-, Builder- und Profilseite. */
export default function RegionList({
    regions,
    dateLabel = "Bearbeitet",
    initialSort = "date",
}: {
    regions: RegionListItem[];
    /** Beschriftet die Datumsspalte, je nachdem welches Datum `date` enthält. */
    dateLabel?: string;
    initialSort?: Exclude<SortKey, "name">;
}) {
    const router = useRouter();
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState<StatusFilter>("all");
    const [sort, setSort] = useState<Sort>({ key: initialSort, descending: true });
    const [visible, setVisible] = useState(BATCH);

    const query = useDeferredValue(search.trim().toLocaleLowerCase("de-DE"));
    const hasPoints = regions.some((region) => region.points !== undefined);

    const sorted = useMemo(() => {
        const filtered = regions.filter((region) => {
            if (status === "finished" && !region.finished) return false;
            if (status === "open" && region.finished) return false;
            return (
                !query ||
                `${region.address} ${region.place ?? ""} ${REGION_TYPE_LABELS[region.type]}`
                    .toLocaleLowerCase("de-DE")
                    .includes(query)
            );
        });
        return filtered.sort((a, b) => (sort.descending ? -1 : 1) * compare(a, b, sort.key));
    }, [regions, query, status, sort]);

    const columns: Array<{ key: SortKey; label: string; className?: string }> = [
        { key: "name", label: "Region" },
        { key: "area", label: "Fläche", className: "text-right" },
        { key: "buildings", label: "Gebäude", className: "hidden text-right md:table-cell" },
        ...(hasPoints ? [{ key: "points" as const, label: "Punkte", className: "hidden text-right md:table-cell" }] : []),
        { key: "date", label: dateLabel, className: "hidden text-right lg:table-cell" },
    ];

    function toggleSort(key: SortKey) {
        setSort((current) =>
            current.key === key
                ? { key, descending: !current.descending }
                : { key, descending: key !== "name" },
        );
        setVisible(BATCH);
    }

    function resetFilters() {
        setSearch("");
        setStatus("all");
    }

    const filtered = sorted.length !== regions.length;

    return (
        <div className="overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.015]">
            {regions.length >= TOOLBAR_FROM && (
                <div className="flex flex-col gap-3 border-b border-white/[0.06] p-3 sm:flex-row sm:items-center sm:p-4">
                    <div className="relative min-w-0 flex-1 sm:max-w-sm">
                        <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-400" />
                        <input
                            type="search"
                            value={search}
                            onChange={(event) => {
                                setSearch(event.target.value);
                                setVisible(BATCH);
                            }}
                            aria-label="Regionen durchsuchen"
                            placeholder={regions.some((r) => r.place) ? "Adresse, Stadt oder Bundesland" : "Adresse"}
                            className="w-full rounded-lg border border-white/[0.08] bg-white/[0.04] py-2 pl-9 pr-3 text-base text-white transition-colors placeholder:text-neutral-400 focus:border-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/40 sm:text-sm"
                        />
                    </div>

                    <SegmentedControl
                        label="Regionen nach Status filtern"
                        value={status}
                        onChange={(value) => {
                            setStatus(value);
                            setVisible(BATCH);
                        }}
                        options={[
                            { key: "all", label: "Alle" },
                            { key: "finished", label: "Fertig" },
                            { key: "open", label: "Im Bau" },
                        ]}
                    />

                    <div className="flex items-center justify-between gap-3 sm:ml-auto">
                        <p aria-live="polite" className="whitespace-nowrap text-sm tabular-nums text-neutral-400">
                            {filtered ? `${formatNumber(sorted.length)} von ${formatRegionCount(regions.length)}` : formatRegionCount(regions.length)}
                        </p>
                        {/* Auf schmalen Geräten sind die meisten Spaltenköpfe ausgeblendet. */}
                        <select
                            value={sort.key}
                            onChange={(event) => {
                                const key = event.target.value as SortKey;
                                setSort({ key, descending: key !== "name" });
                            }}
                            aria-label="Regionen sortieren"
                            className={`rounded-lg border border-white/[0.08] bg-[#1b1b1b] px-2.5 py-2 text-sm text-neutral-200 lg:hidden ${FOCUS}`}
                        >
                            {columns.map((column) => (
                                <option key={column.key} value={column.key}>
                                    {column.label}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
            )}

            {sorted.length === 0 ? (
                <div className="flex flex-col items-center gap-3 px-4 py-14 text-center">
                    <p className="text-sm text-neutral-300">
                        {regions.length === 0 ? "Noch keine Regionen." : "Keine Region passt zu Suche und Filter."}
                    </p>
                    {regions.length > 0 && (
                        <button
                            type="button"
                            onClick={resetFilters}
                            className={`rounded-lg border border-white/[0.1] px-3 py-1.5 text-sm text-neutral-200 transition-colors hover:bg-white/[0.06] ${FOCUS}`}
                        >
                            Zurücksetzen
                        </button>
                    )}
                </div>
            ) : (
                <table className="w-full table-fixed text-sm">
                    <colgroup>
                        <col />
                        <col className="w-28 sm:w-32" />
                        <col className="hidden w-28 md:table-column" />
                        {hasPoints && <col className="hidden w-28 md:table-column" />}
                        <col className="hidden w-36 lg:table-column" />
                    </colgroup>
                    <thead>
                        <tr className="border-b border-white/[0.06] text-neutral-400">
                            {columns.map((column) => {
                                const active = sort.key === column.key;
                                const Icon = sort.descending ? ArrowDown : ArrowUp;
                                return (
                                    <th
                                        key={column.key}
                                        scope="col"
                                        aria-sort={active ? (sort.descending ? "descending" : "ascending") : undefined}
                                        className={cn("px-4 py-2 text-left font-medium sm:px-5", column.className)}
                                    >
                                        <button
                                            type="button"
                                            onClick={() => toggleSort(column.key)}
                                            className={cn(
                                                "inline-flex items-center gap-1 rounded-sm py-1 transition-colors hover:text-white",
                                                FOCUS,
                                                active && "text-white",
                                            )}
                                        >
                                            {column.label}
                                            {active && <Icon aria-hidden className="size-3.5" />}
                                        </button>
                                    </th>
                                );
                            })}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                        {sorted.slice(0, visible).map((region) => {
                            const meta = [
                                region.place && region.address ? region.place : null,
                                region.type !== "default" ? REGION_TYPE_LABELS[region.type] : null,
                                region.role === "builder" ? "Mitgebaut" : null,
                            ].filter(Boolean);

                            return (
                                <tr
                                    key={region.id}
                                    onClick={(event) => {
                                        // Der Link in der Zelle bleibt der eigentliche Weg (Tastatur,
                                        // neuer Tab); die Zeile vergrößert nur seine Klickfläche.
                                        if ((event.target as HTMLElement).closest("a")) return;
                                        if (window.getSelection()?.toString()) return;
                                        router.push(`/region/${region.id}`);
                                    }}
                                    className="group cursor-pointer transition-colors hover:bg-white/[0.03]"
                                >
                                    <td className="px-4 py-3 sm:px-5">
                                        <div className="flex items-start gap-3">
                                            <RegionSwatch colorKey={regionColorKey(region)} className="mt-1 size-3" />
                                            <div className="min-w-0">
                                                <Link
                                                    href={`/region/${region.id}`}
                                                    prefetch={false}
                                                    className={`block truncate rounded-sm font-medium text-white transition-colors group-hover:text-sky-300 ${FOCUS}`}
                                                >
                                                    {regionName(region)}
                                                </Link>
                                                <p className="mt-0.5 truncate text-neutral-400">
                                                    <span className="text-neutral-300">{region.finished ? "Fertig" : "Im Bau"}</span>
                                                    {meta.length > 0 && ` · ${meta.join(" · ")}`}
                                                </p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-3 text-right align-top tabular-nums text-neutral-100 sm:px-5">
                                        {formatArea(region.area)}
                                        <span className="mt-0.5 block text-neutral-400 md:hidden">
                                            {formatNumber(region.buildings)} Geb.
                                        </span>
                                    </td>
                                    <td className="hidden px-4 py-3 text-right align-top tabular-nums text-neutral-200 sm:px-5 md:table-cell">
                                        {formatNumber(region.buildings)}
                                    </td>
                                    {hasPoints && (
                                        <td className="hidden px-4 py-3 text-right align-top tabular-nums text-neutral-200 sm:px-5 md:table-cell">
                                            {formatNumber(region.points ?? 0)}
                                        </td>
                                    )}
                                    <td className="hidden whitespace-nowrap px-4 py-3 text-right align-top tabular-nums text-neutral-400 sm:px-5 lg:table-cell">
                                        {formatDateShort(region.date)}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            )}

            {visible < sorted.length && (
                <button
                    type="button"
                    onClick={() => setVisible((current) => current + BATCH)}
                    className="w-full border-t border-white/[0.06] px-4 py-3.5 text-sm font-medium text-neutral-200 transition-colors hover:bg-white/[0.04] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-400/60"
                >
                    {Math.min(BATCH, sorted.length - visible)} weitere anzeigen
                    <span className="ml-1.5 font-normal text-neutral-400">
                        ({formatNumber(sorted.length - visible)} übrig)
                    </span>
                </button>
            )}
        </div>
    );
}
