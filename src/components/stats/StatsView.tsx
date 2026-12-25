import LanduseBreakdown from "@/components/region/LanduseBreakdown";
import { ActivityChart } from "@/components/stats/StatsCharts";
import GermanyHeatmap from "@/components/stats/GermanyHeatmap";
import Leaderboard from "@/components/stats/Leaderboard";
import SectionHeading from "@/components/common/SectionHeading";
import { formatArea, formatNumber } from "@/components/stats/stateMetrics";
import { stateCodeToName } from "@/lib/federalStates";
import type { GlobalStats } from "@/lib/globalStats";
import { DEFAULT_REGION_COLORS } from "@/lib/regionColors";
import {
    BASE_POINTS_PER_1000_SQM,
    BUILDING_POINT_BONUS,
    FINISHED_MULTIPLIER,
    IN_PROGRESS_MULTIPLIER,
    LANDUSE_WEIGHTS,
} from "@/lib/scoring";
import { Building2, ChevronDown, TrendingDown, TrendingUp } from "lucide-react";
import Link from "next/link";

// Statistisches Bundesamt: Gebietsfläche Deutschlands (357.588 km²).
const GERMANY_AREA_SQM = 357_588_000_000;

const PANEL = "rounded-2xl border border-white/[0.07] bg-white/[0.015]";

/** Standardregionen malt die Karte nach Status, nicht nach Typ — hier daher neutral. */
const TYPE_META: Record<string, { label: string; description?: string; color: string }> = {
    default: { label: "Standard", color: "#a3a3a3" },
    plot: { label: "Plot", description: "Ausgewiesene Flächen für Plots", color: DEFAULT_REGION_COLORS.plot },
    event: { label: "Event", description: "Bei Bauevents entstanden", color: DEFAULT_REGION_COLORS.event },
};

const SECTIONS = [
    { id: "verlauf", label: "Verlauf" },
    { id: "bundeslaender", label: "Bundesländer" },
    { id: "rangliste", label: "Rangliste" },
    { id: "zusammensetzung", label: "Zusammensetzung" },
    { id: "groesste-regionen", label: "Größte Regionen" },
];

const MONTH_SHORT = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];

function formatPercent(value: number, digits: number) {
    return `${value.toLocaleString("de-DE", { minimumFractionDigits: digits, maximumFractionDigits: digits })} %`;
}

function formatGermanyCoverage(percent: number) {
    if (percent === 0) return "0 %";
    if (percent < 0.000001) return "< 0,000001 %";
    return formatPercent(percent, percent < 0.001 ? 6 : percent < 0.1 ? 4 : 2);
}

/**
 * Übersetzt die fertige Fläche in eine greifbare Größe: entweder das größte
 * Bundesland, das schon hineinpasst, oder der Anteil am kleinsten.
 */
function areaComparison(finishedArea: number, states: GlobalStats["states"]): string | null {
    const known = states
        .filter((s): s is typeof s & { officialArea: number } => !!s.officialArea)
        .sort((a, b) => a.officialArea - b.officialArea);
    if (finishedArea <= 0 || known.length === 0) return null;

    const covered = known.filter((s) => s.officialArea <= finishedArea).at(-1);
    if (covered) return `mehr als die gesamte Fläche von ${covered.name}`;

    const smallest = known[0];
    const share = (finishedArea / smallest.officialArea) * 100;
    return `etwa ${formatPercent(share, share < 1 ? 1 : 0)} der Fläche von ${smallest.name}`;
}

function StatusSwatch({ color }: { color: string }) {
    return <span aria-hidden className="inline-block size-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: color }} />;
}

function GermanyBuilt({ stats }: { stats: GlobalStats }) {
    const { finishedArea, totalArea } = stats.totals;
    const inProgressArea = Math.max(0, totalArea - finishedArea);
    const percent = (finishedArea / GERMANY_AREA_SQM) * 100;
    const comparison = areaComparison(finishedArea, stats.states);
    const finishedShare = totalArea > 0 ? (finishedArea / totalArea) * 100 : 0;

    return (
        <div className="flex flex-col p-6 sm:p-8">
            <h3 className="text-sm font-medium text-neutral-300">Deutschland gebaut</h3>
            <p className="mt-2 text-5xl font-semibold tracking-tight tabular-nums text-white sm:text-6xl">
                {formatGermanyCoverage(percent)}
            </p>
            <p className="mt-3 max-w-lg text-sm text-neutral-400 text-pretty">
                <span className="text-neutral-200">{formatArea(finishedArea)}</span> der{" "}
                {formatArea(GERMANY_AREA_SQM)} Landesfläche sind fertig gebaut
                {comparison ? <>, {comparison}</> : null}.
            </p>

            <div className="mt-8 lg:mt-auto lg:pt-10">
                <div className="flex items-baseline justify-between gap-4 text-sm">
                    <span className="text-neutral-400">Beanspruchte Fläche</span>
                    <span className="font-medium tabular-nums text-white">{formatArea(totalArea)}</span>
                </div>
                <div
                    className="mt-2.5 flex h-2 gap-[2px] overflow-hidden rounded-full bg-white/[0.06]"
                    role="img"
                    aria-label={`${formatPercent(finishedShare, 0)} der beanspruchten Fläche sind fertig`}
                >
                    {finishedArea > 0 && (
                        <div style={{ width: `${finishedShare}%`, backgroundColor: DEFAULT_REGION_COLORS.finished }} />
                    )}
                    {inProgressArea > 0 && (
                        <div className="flex-1" style={{ backgroundColor: DEFAULT_REGION_COLORS.inProgress }} />
                    )}
                </div>
                <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1.5 text-sm">
                    <span className="flex items-center gap-2 text-neutral-300">
                        <StatusSwatch color={DEFAULT_REGION_COLORS.finished} />
                        Fertig
                        <span className="tabular-nums text-white">{formatArea(finishedArea)}</span>
                        <span className="tabular-nums text-neutral-400">{formatPercent(finishedShare, 0)}</span>
                    </span>
                    <span className="flex items-center gap-2 text-neutral-300">
                        <StatusSwatch color={DEFAULT_REGION_COLORS.inProgress} />
                        Im Bau
                        <span className="tabular-nums text-white">{formatArea(inProgressArea)}</span>
                        <span className="tabular-nums text-neutral-400">
                            {formatPercent(totalArea > 0 ? 100 - finishedShare : 0, 0)}
                        </span>
                    </span>
                </div>
            </div>
        </div>
    );
}

function TotalsLedger({ totals }: { totals: GlobalStats["totals"] }) {
    const rows = [
        {
            label: "Regionen",
            value: formatNumber(totals.regions),
            detail: `${formatNumber(totals.finished)} fertig · ${formatNumber(totals.inProgress)} im Bau`,
        },
        {
            label: "Gebäude",
            value: formatNumber(totals.buildings),
            detail: `${formatNumber(totals.finishedBuildings)} in fertigen Regionen`,
        },
        {
            label: "Builder",
            value: formatNumber(totals.uniqueBuilders),
            detail: "an mindestens einer Region beteiligt",
        },
    ];

    return (
        <dl className="divide-y divide-white/[0.06] border-t border-white/[0.06] lg:border-l lg:border-t-0">
            {rows.map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-6 px-6 py-5 sm:px-8 lg:py-6">
                    <dt className="min-w-0">
                        <span className="block text-sm font-medium text-neutral-200">{row.label}</span>
                        <span className="mt-0.5 block text-sm text-neutral-400">{row.detail}</span>
                    </dt>
                    <dd className="text-3xl font-semibold tracking-tight tabular-nums text-white">{row.value}</dd>
                </div>
            ))}
        </dl>
    );
}

function YearDelta({ current, previous, year }: { current: number; previous: number; year: number }) {
    if (previous <= 0) {
        return <span className="text-neutral-400">Kein Vergleichswert aus {year}</span>;
    }

    const change = ((current - previous) / previous) * 100;
    const positive = change >= 0;
    const Icon = positive ? TrendingUp : TrendingDown;

    return (
        <span className={`inline-flex items-center gap-1 font-medium ${positive ? "text-emerald-400" : "text-rose-400"}`}>
            <Icon aria-hidden className="size-3.5" />
            {positive ? "+" : "−"}
            {Math.abs(Math.round(change)).toLocaleString("de-DE")} %
        </span>
    );
}

/** Zwölf Monatsbalken des laufenden Jahres; Monate in der Zukunft bleiben eine Grundlinie. */
function MonthBars({ values, currentMonth }: { values: number[]; currentMonth: number }) {
    const max = Math.max(...values, 0);
    return (
        <div aria-hidden className="mt-4">
            <div className="flex h-9 items-end gap-[3px]">
                {values.map((value, i) => {
                    const future = i > currentMonth;
                    const height = max > 0 ? Math.max(2, (value / max) * 36) : 2;
                    return (
                        <span
                            key={i}
                            className={`flex-1 rounded-[2px] ${future ? "bg-white/[0.07]" : i === currentMonth ? "bg-neutral-200" : "bg-neutral-500"}`}
                            style={{ height: future ? 2 : height }}
                        />
                    );
                })}
            </div>
            <div className="mt-1.5 flex justify-between text-[11px] text-neutral-400">
                <span>{MONTH_SHORT[0]}</span>
                <span>{MONTH_SHORT[11]}</span>
            </div>
        </div>
    );
}

function YearToDate({ stats }: { stats: GlobalStats }) {
    const { yearToDate: ytd } = stats;
    const generated = new Date(stats.generatedAt);
    const berlinMonth = Number(
        new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", month: "numeric" }).format(generated),
    ) - 1;
    const todayLabel = generated.toLocaleDateString("de-DE", { day: "numeric", month: "long", timeZone: "Europe/Berlin" });

    const months = Array.from({ length: 12 }, (_, i) =>
        stats.timeline.find((t) => t.month === `${ytd.year}-${String(i + 1).padStart(2, "0")}`),
    );

    const figures = [
        {
            label: "Neue Gebäude",
            value: formatNumber(ytd.buildings),
            current: ytd.buildings,
            previous: ytd.previous.buildings,
            previousLabel: formatNumber(ytd.previous.buildings),
            monthly: months.map((m) => m?.buildings ?? 0),
        },
        {
            label: "Neue Fläche",
            value: formatArea(ytd.area),
            current: ytd.area,
            previous: ytd.previous.area,
            previousLabel: formatArea(ytd.previous.area),
            monthly: months.map((m) => m?.area ?? 0),
        },
        {
            label: "Neue Regionen",
            value: formatNumber(ytd.regions),
            current: ytd.regions,
            previous: ytd.previous.regions,
            previousLabel: formatNumber(ytd.previous.regions),
            monthly: months.map((m) => m?.created ?? 0),
        },
    ];

    return (
        <div className="border-t border-white/[0.06] px-6 py-6 sm:px-8 sm:py-7">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <h3 className="text-base font-semibold text-white">Neu in {ytd.year}</h3>
                <p className="text-sm text-neutral-400">
                    1. Januar bis {todayLabel}, verglichen mit demselben Zeitraum {ytd.year - 1}
                </p>
            </div>

            <dl className="mt-5 grid grid-cols-1 gap-x-10 gap-y-7 sm:grid-cols-3">
                {figures.map((figure) => (
                    <div key={figure.label} className="min-w-0">
                        <dt className="text-sm text-neutral-400">{figure.label}</dt>
                        <dd className="mt-1 text-3xl font-semibold tracking-tight tabular-nums text-white">
                            {figure.value}
                        </dd>
                        <dd className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                            <YearDelta current={figure.current} previous={figure.previous} year={ytd.year - 1} />
                            {figure.previous > 0 && (
                                <span className="text-neutral-400">
                                    {ytd.year - 1}: <span className="tabular-nums">{figure.previousLabel}</span>
                                </span>
                            )}
                        </dd>
                        <dd>
                            <MonthBars values={figure.monthly} currentMonth={berlinMonth} />
                        </dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}

function RegionTypes({ byType }: { byType: GlobalStats["byType"] }) {
    const total = byType.reduce((sum, t) => sum + t.count, 0);
    const rows = [...byType].sort((a, b) => b.count - a.count);

    return (
        <div className={`${PANEL} p-5 sm:p-6`}>
            <h3 className="text-sm font-semibold text-white">Regionstypen</h3>
            {total === 0 ? (
                <p className="py-10 text-center text-sm text-neutral-400">Noch keine Regionen angelegt.</p>
            ) : (
                <>
                    <div className="mt-4 flex h-3 w-full gap-[2px] overflow-hidden rounded-full" aria-hidden>
                        {rows.map((t) => (
                            <div
                                key={t.type}
                                className="shrink-0"
                                style={{
                                    width: `${(t.count / total) * 100}%`,
                                    backgroundColor: TYPE_META[t.type]?.color ?? "#a3a3a3",
                                }}
                            />
                        ))}
                    </div>
                    <table className="mt-4 w-full text-sm">
                        <caption className="sr-only">Regionen nach Typ</caption>
                        <thead>
                            <tr className="text-xs text-neutral-400">
                                <th scope="col" className="pb-2 text-left font-medium">Typ</th>
                                <th scope="col" className="pb-2 text-right font-medium">Regionen</th>
                                <th scope="col" className="pb-2 text-right font-medium">Fläche</th>
                                <th scope="col" className="pb-2 text-right font-medium">Gebäude</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((t) => {
                                const meta = TYPE_META[t.type] ?? { label: t.type, color: "#a3a3a3" };
                                return (
                                    <tr key={t.type} className="border-t border-white/[0.05]">
                                        <th scope="row" className="py-2.5 text-left font-normal">
                                            <span className="flex items-start gap-2.5">
                                                <span className="mt-1.5">
                                                    <StatusSwatch color={meta.color} />
                                                </span>
                                                <span>
                                                    <span className="block text-neutral-100">{meta.label}</span>
                                                    {meta.description && (
                                                        <span className="hidden text-xs text-neutral-400 sm:block">{meta.description}</span>
                                                    )}
                                                </span>
                                            </span>
                                        </th>
                                        <td className="whitespace-nowrap py-2.5 pl-3 text-right align-top tabular-nums text-white">
                                            {formatNumber(t.count)}
                                            <span className="block text-xs text-neutral-400">
                                                {formatPercent((t.count / total) * 100, 0)}
                                            </span>
                                        </td>
                                        <td className="whitespace-nowrap py-2.5 pl-3 text-right align-top tabular-nums text-neutral-300">
                                            {formatArea(t.totalArea)}
                                        </td>
                                        <td className="whitespace-nowrap py-2.5 pl-3 text-right align-top tabular-nums text-neutral-300">
                                            {formatNumber(t.buildings)}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </>
            )}
        </div>
    );
}

type TopRegion = GlobalStats["topRegions"][number];

function TopRegionRow({ region, rank }: { region: TopRegion; rank: number }) {
    const title = region.address || region.city;
    const place = [region.address ? region.city : null, region.state ? stateCodeToName(region.state) : null]
        .filter(Boolean)
        .join(", ");
    const status = region.finished
        ? { label: "Fertig", color: DEFAULT_REGION_COLORS.finished }
        : { label: "Im Bau", color: DEFAULT_REGION_COLORS.inProgress };

    return (
        <li>
            <Link
                href={`/region/${region.id}`}
                prefetch={false}
                className="group grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-x-3 px-5 py-3.5 transition-colors duration-150 hover:bg-white/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-400/60 sm:px-6"
            >
                <span className="text-sm font-semibold tabular-nums text-neutral-400">{rank}</span>
                <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-white transition-colors group-hover:text-sky-300">
                        {title}
                    </span>
                    <span className="mt-0.5 flex items-center gap-2 text-xs text-neutral-400">
                        <span className="truncate">{place}</span>
                        <span className="flex shrink-0 items-center gap-1.5">
                            <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: status.color }} />
                            {status.label}
                        </span>
                    </span>
                </span>
                <span className="text-right">
                    <span className="block text-sm font-semibold tabular-nums text-white">{formatArea(region.area)}</span>
                    {region.buildings > 0 && (
                        <span className="mt-0.5 flex items-center justify-end gap-1 text-xs tabular-nums text-neutral-400">
                            <Building2 aria-hidden className="size-3" />
                            {formatNumber(region.buildings)}
                            <span className="sr-only">Gebäude</span>
                        </span>
                    )}
                </span>
            </Link>
        </li>
    );
}

function TopRegions({ regions }: { regions: TopRegion[] }) {
    const half = Math.ceil(regions.length / 2);
    const columns = [regions.slice(0, half), regions.slice(half)].filter((c) => c.length > 0);

    return (
        <div className={`${PANEL} grid overflow-hidden lg:grid-cols-2`}>
            {columns.map((column, c) => (
                <ol
                    key={c}
                    start={c * half + 1}
                    className={`divide-y divide-white/[0.05] ${c > 0 ? "border-t border-white/[0.06] lg:border-l lg:border-t-0" : ""}`}
                >
                    {column.map((region, i) => (
                        <TopRegionRow key={region.id} region={region} rank={c * half + i + 1} />
                    ))}
                </ol>
            ))}
        </div>
    );
}

export default function StatsView({ stats }: { stats: GlobalStats }) {
    const generated = new Date(stats.generatedAt);
    const generatedLabel = generated.toLocaleString("de-DE", {
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Europe/Berlin",
    });

    return (
        <div className="container mx-auto px-4 pb-24 pt-28 [&_section]:scroll-mt-28">
            <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
                <div className="max-w-2xl">
                    <h1 className="text-4xl font-bold tracking-tight text-white text-balance md:text-5xl">Statistiken</h1>
                    <p className="mt-3 text-base text-neutral-400 text-pretty">
                        Wie weit BTE Germany beim Nachbau Deutschlands im Maßstab 1:1 ist, gemessen an allen
                        eingetragenen Regionen.
                    </p>
                </div>
                <p className="text-sm text-neutral-400">
                    Stand: <time dateTime={stats.generatedAt}>{generatedLabel} Uhr</time>
                </p>
            </header>

            <nav aria-label="Abschnitte" className="mt-6 -mx-1 flex flex-wrap gap-x-1 gap-y-1">
                {SECTIONS.map((section) => (
                    <a
                        key={section.id}
                        href={`#${section.id}`}
                        className="rounded-md px-2.5 py-1.5 text-sm text-neutral-400 transition-colors duration-150 hover:bg-white/[0.05] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60"
                    >
                        {section.label}
                    </a>
                ))}
            </nav>

            <section aria-labelledby="ueberblick" className={`${PANEL} mt-6 overflow-hidden`}>
                <h2 id="ueberblick" className="sr-only">
                    Überblick
                </h2>
                <div className="grid lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
                    <GermanyBuilt stats={stats} />
                    <TotalsLedger totals={stats.totals} />
                </div>
                <YearToDate stats={stats} />
            </section>

            <div className="mt-16 space-y-16">
                <section aria-labelledby="verlauf" className="space-y-4">
                    <SectionHeading
                        id="verlauf"
                        title="Verlauf"
                        description="Neu angelegte Regionen je Monat, aufgeteilt nach ihrem heutigen Status."
                    />
                    <div className={`${PANEL} p-5 sm:p-6`}>
                        <ActivityChart data={stats.timeline} currentYear={stats.yearToDate.year} />
                    </div>
                </section>

                <GermanyHeatmap states={stats.states} />

                <Leaderboard players={stats.ranking} />

                <section aria-labelledby="zusammensetzung" className="space-y-4">
                    <SectionHeading
                        id="zusammensetzung"
                        title="Zusammensetzung"
                        description="Welche Arten von Regionen es gibt und welche Flächen darin liegen."
                    />
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                        <RegionTypes byType={stats.byType} />
                        <div className={`${PANEL} p-5 sm:p-6`}>
                            <h3 className="mb-4 text-sm font-semibold text-white">Flächennutzung</h3>
                            <LanduseBreakdown landuse={stats.landuse} coverage={stats.landuseCoverage} />
                        </div>
                    </div>
                </section>

                {stats.topRegions.length > 0 && (
                    <section aria-labelledby="groesste-regionen" className="space-y-4">
                        <SectionHeading
                            id="groesste-regionen"
                            title="Größte Regionen"
                            description={`Die ${stats.topRegions.length} flächenmäßig größten Regionen.`}
                        />
                        <TopRegions regions={stats.topRegions} />
                    </section>
                )}

                <ScoringExplainer />
            </div>
        </div>
    );
}

function ScoringExplainer() {
    return (
        <details className={`group ${PANEL} overflow-hidden [&_summary::-webkit-details-marker]:hidden`}>
            <summary className="flex cursor-pointer list-none select-none items-center justify-between gap-2 px-5 py-4 transition-colors duration-150 hover:bg-white/[0.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-400/60 sm:px-6">
                <h2 className="text-base font-semibold text-white">Wie werden die Punkte berechnet?</h2>
                <ChevronDown aria-hidden className="size-4 text-neutral-400 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" />
            </summary>
            <div className="space-y-6 border-t border-white/[0.06] px-5 py-6 text-sm leading-relaxed text-neutral-300 sm:px-6">
                <p className="max-w-3xl text-pretty">
                    Das Punktesystem soll <span className="text-white">tatsächlich gebaute Flächen</span> stärker belohnen
                    als unbebaute Naturflächen. Die Punkte einer Region werden immer gleichmäßig auf das gesamte Team
                    (Ersteller:in + eingetragene Mitbuilder) verteilt, damit Gemeinschaftsprojekte nicht bestraft werden.
                </p>

                <div className="grid grid-cols-1 gap-x-10 gap-y-8 md:grid-cols-3">
                    <div>
                        <h3 className="mb-3 text-xs font-medium text-neutral-400">Grundformel</h3>
                        <div className="space-y-2 font-mono text-xs leading-relaxed text-neutral-200">
                            <p>
                                <span className="text-sky-300">baseArea</span> = Fläche (m²) / 1000 ×{" "}
                                <span className="text-sky-300">{BASE_POINTS_PER_1000_SQM}</span>
                            </p>
                            <p>
                                <span className="text-emerald-300">raw</span> = baseArea × landuseMultiplier
                            </p>
                            <p>
                                <span className="text-amber-300">total</span> = (raw + buildings ×{" "}
                                <span className="text-sky-300">{BUILDING_POINT_BONUS}</span>) × finishedMultiplier
                            </p>
                            <p>
                                <span className="text-rose-300">pro Builder</span> = total / Teamgröße
                            </p>
                        </div>
                    </div>

                    <div>
                        <h3 className="mb-3 text-xs font-medium text-neutral-400">Landuse-Gewichte</h3>
                        <dl className="space-y-1.5 text-xs">
                            {Object.entries(LANDUSE_WEIGHTS)
                                .sort(([, a], [, b]) => b - a)
                                .map(([key, weight]) => (
                                    <div key={key} className="flex items-center justify-between">
                                        <dt className="capitalize text-neutral-300">{key}</dt>
                                        <dd className="tabular-nums text-white">×{weight.toLocaleString("de-DE", { minimumFractionDigits: 2 })}</dd>
                                    </div>
                                ))}
                        </dl>
                        <p className="mt-3 text-xs text-neutral-400">
                            Gewichteter Durchschnitt anhand der OSM-Flächennutzung. Ohne Daten: ×1,00.
                        </p>
                    </div>

                    <div>
                        <h3 className="mb-3 text-xs font-medium text-neutral-400">Status-Multiplikator</h3>
                        <dl className="space-y-1.5 text-xs">
                            <div className="flex items-center justify-between">
                                <dt className="text-neutral-300">Fertig</dt>
                                <dd className="tabular-nums text-white">×{FINISHED_MULTIPLIER.toLocaleString("de-DE", { minimumFractionDigits: 2 })}</dd>
                            </div>
                            <div className="flex items-center justify-between">
                                <dt className="text-neutral-300">Im Bau</dt>
                                <dd className="tabular-nums text-white">×{IN_PROGRESS_MULTIPLIER.toLocaleString("de-DE", { minimumFractionDigits: 2 })}</dd>
                            </div>
                        </dl>
                        <p className="mt-3 text-xs text-neutral-400">
                            Fertige Regionen bekommen einen Bonus, angefangene Regionen zählen reduziert.
                        </p>
                    </div>
                </div>

                <p className="text-xs text-neutral-400">
                    Beispiel: Eine 10.000 m² große, fertiggestellte Wohngebietsregion mit 40 Gebäuden,
                    allein gebaut, ergibt etwa (10 × 1,5 × 1,0 + 40 × 2) × 1,2 ≈{" "}
                    <span className="font-semibold text-white">114 Punkte</span>.
                </p>
            </div>
        </details>
    );
}
