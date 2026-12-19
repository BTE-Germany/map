"use client";

import { useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import {
    ArrowDownIcon, ArrowUpIcon, Building2, CheckCircle2Icon, ChevronDownIcon,
    ChevronUpIcon, LandPlot, Loader2Icon, SearchIcon, Sparkles, Users,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import {
    Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { isMcUsername, useMcUser, useMcUserByName } from "@/dataHooks/minecraft/useMcUser";
import { useDebounced } from "@/hooks/use-debounced";
import { cn } from "@/lib/utils";
import type { PlayerScore } from "@/lib/scoring";
import { formatArea, formatNumber } from "./stateMetrics";

export type SortKey = "points" | "area" | "buildings" | "regions" | "finished";

export interface Column {
    key: SortKey;
    label: string;
    icon: React.ReactNode;
    getValue: (p: PlayerScore) => number;
    format: (v: number) => string;
    align?: "right" | "left";
}

const formatInt = formatNumber;

export const COLUMNS: Column[] = [
    { key: "points", label: "Punkte", icon: <Sparkles className="size-3.5" />, getValue: (p) => p.totalPoints, format: formatInt, align: "right" },
    { key: "area", label: "Fläche", icon: <LandPlot className="size-3.5" />, getValue: (p) => p.totalArea, format: formatArea, align: "right" },
    { key: "buildings", label: "Gebäude", icon: <Building2 className="size-3.5" />, getValue: (p) => p.buildings, format: formatInt, align: "right" },
    { key: "regions", label: "Regionen", icon: <Users className="size-3.5" />, getValue: (p) => p.regionCount, format: formatInt, align: "right" },
    { key: "finished", label: "Fertig", icon: <CheckCircle2Icon className="size-3.5" />, getValue: (p) => p.finishedRegionCount, format: formatInt, align: "right" },
];

const ROW_HEIGHT = 52;
const PREVIEW_ROW_COUNT = 9;
const COLLAPSED_HEIGHT = 352;
const EXPANDED_HEIGHT = 576;

/**
 * Eased alpha ramp for den Ausblend-Verlauf am unteren Tabellenrand: [Position %, Alpha].
 * Ein 3-Stop-Verlauf steigt in der Mitte zu schnell an und erzeugt eine sichtbare Kante.
 */
const FADE_STOPS: [number, number][] = [
    [0, 0], [12, 0.03], [24, 0.1], [36, 0.22], [48, 0.38],
    [60, 0.56], [72, 0.73], [84, 0.88], [93, 0.97], [100, 1],
];

/** Blendet auf die echte Seitenfarbe aus, damit unten keine dunklere Kante stehen bleibt. */
const FADE_GRADIENT = `linear-gradient(to bottom, ${FADE_STOPS
    .map(([pos, alpha]) => `color-mix(in oklab, var(--color-background) ${alpha * 100}%, transparent) ${pos}%`)
    .join(", ")})`;

/** Gleiche Kurve als Maske — ohne sie bricht der backdrop-blur an der Oberkante hart ab. */
const FADE_MASK = `linear-gradient(to bottom, ${FADE_STOPS
    .map(([pos, alpha]) => `rgba(0,0,0,${alpha}) ${pos}%`)
    .join(", ")})`;
const VIRTUAL_OVERSCAN = 6;

interface RankedPlayer extends PlayerScore {
    rank: number;
}

/**
 * Vollständige, durchsuchbare Wertung. Die Sortierung kommt von außen, damit
 * Podest und Tabelle immer dieselbe Kennzahl zeigen.
 */
export default function ExtendedRankingTable({
    players,
    sortKey,
    onSortKeyChange,
}: {
    players: PlayerScore[];
    sortKey: SortKey;
    onSortKeyChange: (key: SortKey) => void;
}) {
    const { data: sessionData } = useSession();
    const currentUserUuid = sessionData?.user?.minecraft_uuid ?? null;

    const [search, setSearch] = useState("");
    const [isExpanded, setIsExpanded] = useState(false);
    const [firstVisibleIndex, setFirstVisibleIndex] = useState(0);
    const tableViewportRef = useRef<HTMLDivElement>(null);

    const ranked = useMemo<RankedPlayer[]>(() => {
        const col = COLUMNS.find((c) => c.key === sortKey)!;
        return [...players]
            .sort((a, b) => col.getValue(b) - col.getValue(a))
            .map((p, i) => ({ ...p, rank: i + 1 }));
    }, [players, sortKey]);

    // Names live on playerdb, not in the ranking rows, so a name is searched by
    // resolving it to a UUID and matching that. Debounced: the local UUID filter
    // stays instant, only the lookup waits for the typing to stop.
    const query = search.trim();
    const debouncedQuery = useDebounced(query, 350);
    const nameLookup = useMcUserByName(debouncedQuery);
    const isLookingUp = nameLookup.isFetching || (!!query && query !== debouncedQuery && isMcUsername(query));
    const matchedUuid = nameLookup.data?.raw_id?.toLowerCase() ?? null;

    const filtered = useMemo(() => {
        const q = query.toLowerCase();
        if (!q) return ranked;
        return ranked.filter((p) => {
            const uuid = p.uuid.toLowerCase();
            return uuid === matchedUuid || uuid.includes(q);
        });
    }, [ranked, query, matchedUuid]);

    /** Why the table is empty — a missing name reads differently from a typo. */
    const emptyMessage = (() => {
        if (isLookingUp) return "Suche Spieler…";
        if (nameLookup.data) {
            return `${nameLookup.data.username} hat noch keine Regionen und ist damit nicht in der Wertung.`;
        }
        if (isMcUsername(query)) {
            return `Kein Minecraft-Account „${query}“ gefunden — bitte den vollständigen Namen eingeben.`;
        }
        return "Keine Builder gefunden.";
    })();

    const me = currentUserUuid
        ? ranked.find((p) => p.uuid.toLowerCase() === currentUserUuid.toLowerCase())
        : null;

    const canExpand = filtered.length > PREVIEW_ROW_COUNT;
    const virtualized = isExpanded && filtered.length > PREVIEW_ROW_COUNT * 2;
    const visibleRange = useMemo(() => {
        if (!isExpanded && canExpand) {
            return { start: 0, end: Math.min(filtered.length, PREVIEW_ROW_COUNT) };
        }
        if (!virtualized) return { start: 0, end: filtered.length };

        const visibleRows = Math.ceil(EXPANDED_HEIGHT / ROW_HEIGHT);
        const start = Math.max(0, firstVisibleIndex - VIRTUAL_OVERSCAN);
        const end = Math.min(filtered.length, start + visibleRows + VIRTUAL_OVERSCAN * 2);
        return { start, end };
    }, [canExpand, filtered.length, firstVisibleIndex, isExpanded, virtualized]);

    const visiblePlayers = filtered.slice(visibleRange.start, visibleRange.end);
    const topSpacerHeight = visibleRange.start * ROW_HEIGHT;
    const bottomSpacerHeight = (filtered.length - visibleRange.end) * ROW_HEIGHT;

    function resetTableScroll() {
        setFirstVisibleIndex(0);
        tableViewportRef.current?.scrollTo({ top: 0 });
    }

    function collapseTable() {
        setIsExpanded(false);
        resetTableScroll();
    }

    return (
        <div>
            <header className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-white/[0.05]">
                <div>
                    <h3 className="text-sm font-semibold text-white">Alle Builder</h3>
                    <p className="text-xs text-neutral-400">
                        {query
                            ? `${filtered.length.toLocaleString("de-DE")} von ${ranked.length.toLocaleString("de-DE")} Buildern`
                            : `${ranked.length.toLocaleString("de-DE")} Builder mit Aktivität`}
                    </p>
                </div>

                <div className="relative w-full sm:w-72">
                    {isLookingUp ? (
                        <Loader2Icon className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 animate-spin text-neutral-400 pointer-events-none" />
                    ) : (
                        <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-neutral-400 pointer-events-none" />
                    )}
                    <input
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value);
                            resetTableScroll();
                        }}
                        placeholder="Minecraft-Name oder UUID…"
                        aria-label="Builder nach vollständigem Minecraft-Namen oder UUID suchen"
                        autoComplete="off"
                        spellCheck={false}
                        className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg pl-8 pr-3 py-2 text-sm text-white placeholder:text-neutral-400 focus:outline-none focus:border-white/25 focus-visible:ring-2 focus-visible:ring-sky-400/40 transition-colors"
                    />
                </div>
            </header>

            {me && (
                <MeBanner me={me} />
            )}

            <div className="relative">
                <motion.div
                    id="complete-builder-ranking"
                    ref={tableViewportRef}
                    initial={false}
                    animate={{
                        height: canExpand
                            ? isExpanded ? EXPANDED_HEIGHT : COLLAPSED_HEIGHT
                            : "auto",
                    }}
                    transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                    onScroll={(event) => {
                        if (!virtualized) return;
                        const nextIndex = Math.floor(event.currentTarget.scrollTop / ROW_HEIGHT);
                        setFirstVisibleIndex((current) => current === nextIndex ? current : nextIndex);
                    }}
                    className={cn(
                        "scrollbar-thin",
                        isExpanded ? "overflow-y-auto" : "overflow-y-hidden",
                    )}
                >
                    <Table>
                        <TableHeader className="sticky top-0 z-10 bg-[#161616]">
                            <TableRow className="border-white/[0.06] hover:bg-transparent">
                                <TableHead className="w-12 text-right text-xs font-medium text-neutral-400">
                                    Rang
                                </TableHead>
                                <TableHead className="text-xs font-medium text-neutral-400">
                                    Builder
                                </TableHead>
                                {COLUMNS.map((col) => (
                                    <SortHead
                                        key={col.key}
                                        col={col}
                                        active={sortKey === col.key}
                                        onClick={() => {
                                            onSortKeyChange(col.key);
                                            resetTableScroll();
                                        }}
                                    />
                                ))}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filtered.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={2 + COLUMNS.length} className="text-center text-neutral-400 py-10 text-sm">
                                        {emptyMessage}
                                    </TableCell>
                                </TableRow>
                            ) : (
                                <>
                                    {topSpacerHeight > 0 ? (
                                        <TableRow aria-hidden="true" className="border-0 hover:bg-transparent">
                                            <TableCell
                                                colSpan={2 + COLUMNS.length}
                                                className="p-0"
                                                style={{ height: topSpacerHeight }}
                                            />
                                        </TableRow>
                                    ) : null}
                                    {visiblePlayers.map((player) => (
                                        <PlayerRow
                                            key={player.uuid}
                                            player={player}
                                            sortKey={sortKey}
                                            isMe={!!currentUserUuid && player.uuid.toLowerCase() === currentUserUuid.toLowerCase()}
                                        />
                                    ))}
                                    {bottomSpacerHeight > 0 ? (
                                        <TableRow aria-hidden="true" className="border-0 hover:bg-transparent">
                                            <TableCell
                                                colSpan={2 + COLUMNS.length}
                                                className="p-0"
                                                style={{ height: bottomSpacerHeight }}
                                            />
                                        </TableRow>
                                    ) : null}
                                </>
                            )}
                        </TableBody>
                    </Table>
                </motion.div>

                <AnimatePresence>
                    {!isExpanded && canExpand ? (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="pointer-events-none absolute inset-x-0 bottom-0 flex h-44 items-end justify-center pb-5"
                        >
                            <div
                                aria-hidden="true"
                                className="absolute inset-0 backdrop-blur-[2px]"
                                style={{ maskImage: FADE_MASK, WebkitMaskImage: FADE_MASK }}
                            />
                            <div
                                aria-hidden="true"
                                className="absolute inset-0"
                                style={{ backgroundImage: FADE_GRADIENT }}
                            />
                            <button
                                type="button"
                                aria-expanded={false}
                                aria-controls="complete-builder-ranking"
                                onClick={() => setIsExpanded(true)}
                                className="pointer-events-auto relative inline-flex items-center gap-2 rounded-full border border-white/10 bg-neutral-900/90 px-4 py-2 text-xs font-semibold text-white shadow-xl shadow-black/30 transition-colors hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300/50"
                            >
                                Mehr anzeigen
                                <ChevronDownIcon className="size-3.5" />
                            </button>
                        </motion.div>
                    ) : null}
                </AnimatePresence>
            </div>

            {isExpanded && canExpand ? (
                <div className="flex justify-center border-t border-white/[0.04] px-4 py-3">
                    <button
                        type="button"
                        aria-expanded={true}
                        aria-controls="complete-builder-ranking"
                        onClick={collapseTable}
                        className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-neutral-400 transition-colors hover:bg-white/[0.04] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300/50"
                    >
                        Weniger anzeigen
                        <ChevronUpIcon className="size-3.5" />
                    </button>
                </div>
            ) : null}
        </div>
    );
}

function SortHead({ col, active, onClick }: { col: Column; active: boolean; onClick: () => void }) {
    return (
        <TableHead className="text-right" aria-sort={active ? "descending" : undefined}>
            <button
                type="button"
                onClick={onClick}
                className={cn(
                    "inline-flex items-center gap-1.5 rounded text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60",
                    active ? "text-white" : "text-neutral-400 hover:text-neutral-100",
                )}
            >
                {col.label}
                <ArrowDownIcon className={cn("size-3", active ? "opacity-100" : "opacity-0")} aria-hidden />
            </button>
        </TableHead>
    );
}

function PlayerRow({
    player, sortKey, isMe,
}: {
    player: RankedPlayer;
    sortKey: SortKey;
    isMe: boolean;
}) {
    const { data: mc } = useMcUser(player.uuid);
    const username = mc?.username ?? player.uuid.slice(0, 8);
    const avatar = mc?.avatar ?? `https://minotar.net/helm/${player.uuid}`;

    return (
        <TableRow
            className={cn(
                "h-[52px] border-white/[0.04] transition-colors",
                isMe
                    ? "bg-sky-500/10 hover:bg-sky-500/15 ring-1 ring-sky-500/30"
                    : "hover:bg-white/[0.02]",
            )}
        >
            <TableCell className="text-right">
                <span
                    className={cn(
                        "inline-flex items-center justify-center min-w-8 px-1.5 h-6 rounded-md text-xs font-semibold tabular-nums",
                        player.rank === 1 && "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30",
                        player.rank === 2 && "bg-neutral-400/15 text-neutral-200 ring-1 ring-neutral-400/30",
                        player.rank === 3 && "bg-orange-500/15 text-orange-300 ring-1 ring-orange-500/30",
                        player.rank > 3 && "text-neutral-300",
                    )}
                >
                    {player.rank}
                </span>
            </TableCell>
            <TableCell>
                <Link
                    href={`/builder/${player.uuid}`}
                    prefetch={false}
                    aria-label={`Builderprofil von ${username} öffnen`}
                    className="group flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/50"
                >
                    <img src={avatar} alt={username} className="size-7 rounded-md shrink-0" />
                    <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-white transition-colors group-hover:text-sky-300">
                            {username}
                            {isMe && (
                                <span className="ml-2 rounded bg-sky-400/15 px-1.5 py-0.5 text-[11px] font-semibold text-sky-200">Du</span>
                            )}
                        </p>
                    </div>
                </Link>
            </TableCell>
            {COLUMNS.map((col) => {
                const v = col.getValue(player);
                return (
                    <TableCell
                        key={col.key}
                        className={cn(
                            "whitespace-nowrap text-right tabular-nums",
                            sortKey === col.key ? "text-white font-semibold" : "text-neutral-300",
                        )}
                    >
                        {col.format(v)}
                    </TableCell>
                );
            })}
        </TableRow>
    );
}

function MeBanner({ me }: { me: RankedPlayer }) {
    const { data: mc } = useMcUser(me.uuid);
    const username = mc?.username ?? me.uuid.slice(0, 8);
    const avatar = mc?.avatar ?? `https://minotar.net/helm/${me.uuid}`;

    return (
        <Link
            href={`/builder/${me.uuid}`}
            prefetch={false}
            aria-label={`Eigenes Builderprofil von ${username} öffnen`}
            className="group flex items-center justify-between gap-3 border-b border-sky-500/20 bg-sky-500/[0.07] px-5 py-3 transition-colors hover:bg-sky-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-400/50"
        >
            <div className="flex items-center gap-3">
                <div className="inline-flex items-center justify-center size-9 rounded-lg bg-sky-500/15 ring-1 ring-sky-500/30 text-sky-300 text-sm font-bold tabular-nums">
                    #{me.rank}
                </div>
                <img src={avatar} alt={username} className="size-8 rounded-md" />
                <div>
                    <p className="text-xs font-medium text-sky-200">
                        Deine Position
                    </p>
                    <p className="text-sm font-semibold text-white transition-colors group-hover:text-sky-200">
                        {username}
                        <span className="ml-2 text-xs font-normal text-neutral-300">
                            {formatInt(me.totalPoints)} Punkte · {formatArea(me.totalArea)}
                            {me.buildings > 0 && ` · ${formatInt(me.buildings)} Gebäude`}
                        </span>
                    </p>
                </div>
            </div>
            <ArrowUpIcon className="size-4 text-sky-300/60" />
        </Link>
    );
}
