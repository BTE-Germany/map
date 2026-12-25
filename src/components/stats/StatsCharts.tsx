"use client";

import { useMemo, useState } from "react";
import { useReducedMotion } from "@mantine/hooks";
import { Building2, LandPlot, Map as MapIcon } from "lucide-react";
import {
    Bar,
    BarChart,
    CartesianGrid,
    ReferenceArea,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import type { GlobalStats } from "@/lib/globalStats";
import { DEFAULT_REGION_COLORS } from "@/lib/regionColors";
import SegmentedControl from "@/components/common/SegmentedControl";
import { formatArea, formatAreaShort, formatNumber } from "@/lib/format";

type TimelineEntry = GlobalStats["timeline"][number];
type ActivityMetric = "regions" | "buildings" | "area";

const ACTIVITY_METRICS: Record<
    ActivityMetric,
    {
        label: string;
        icon: React.ReactNode;
        finished: (t: TimelineEntry) => number;
        total: (t: TimelineEntry) => number;
        format: (v: number) => string;
        axis: (v: number) => string;
    }
> = {
    regions: {
        label: "Regionen",
        icon: <MapIcon className="size-3.5" />,
        finished: (t) => t.finished,
        total: (t) => t.created,
        format: formatNumber,
        axis: (v) => COMPACT.format(v),
    },
    buildings: {
        label: "Gebäude",
        icon: <Building2 className="size-3.5" />,
        finished: (t) => t.finishedBuildings,
        total: (t) => t.buildings,
        format: formatNumber,
        axis: (v) => COMPACT.format(v),
    },
    area: {
        label: "Fläche",
        icon: <LandPlot className="size-3.5" />,
        finished: (t) => t.finishedArea,
        total: (t) => t.area,
        format: formatArea,
        axis: formatAreaShort,
    },
};

const COMPACT = new Intl.NumberFormat("de-DE", { notation: "compact", maximumFractionDigits: 1 });
const MONTH_LABEL = new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric", timeZone: "UTC" });

/** Achsen- und Rasterfarben: neutral-400 erfüllt auf dem Seitenhintergrund 4,5:1. */
const AXIS_COLOR = "#a3a3a3";
const GRID_COLOR = "rgba(255,255,255,0.06)";

function monthLabel(month: string) {
    const [year, m] = month.split("-").map(Number);
    return MONTH_LABEL.format(new Date(Date.UTC(year, m - 1, 1)));
}

/**
 * Lückenlose Monatsreihe vom ersten bis zum letzten Monat: Monate ohne neue
 * Regionen müssen als leere Spalte erscheinen, sonst rückt die Zeitachse
 * unbemerkt zusammen.
 */
function continuousMonths(data: TimelineEntry[]): TimelineEntry[] {
    if (data.length === 0) return [];
    const byMonth = new Map(data.map((d) => [d.month, d]));
    const [firstYear, firstMonth] = data[0].month.split("-").map(Number);
    const [lastYear, lastMonth] = data[data.length - 1].month.split("-").map(Number);
    const result: TimelineEntry[] = [];
    for (let y = firstYear, m = firstMonth; y < lastYear || (y === lastYear && m <= lastMonth); m === 12 ? (y++, m = 1) : m++) {
        const key = `${y}-${String(m).padStart(2, "0")}`;
        result.push(
            byMonth.get(key) ?? {
                month: key,
                created: 0,
                finished: 0,
                buildings: 0,
                finishedBuildings: 0,
                area: 0,
                finishedArea: 0,
            },
        );
    }
    return result;
}

interface ActivityTooltipProps {
    active?: boolean;
    payload?: Array<{ payload: { month: string; finished: number; inProgress: number } }>;
    format: (v: number) => string;
}

function ActivityTooltip({ active, payload, format }: ActivityTooltipProps) {
    if (!active || !payload?.length) return null;
    const { month, finished, inProgress } = payload[0].payload;
    return (
        <div className="min-w-44 rounded-lg border border-white/10 bg-neutral-950 px-3 py-2.5 text-xs shadow-xl shadow-black/40">
            <p className="font-semibold text-white">{monthLabel(month)}</p>
            <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                <dt className="flex items-center gap-1.5 text-neutral-400">
                    <span className="size-2 rounded-[2px]" style={{ backgroundColor: DEFAULT_REGION_COLORS.finished }} />
                    Fertig
                </dt>
                <dd className="text-right tabular-nums text-white">{format(finished)}</dd>
                <dt className="flex items-center gap-1.5 text-neutral-400">
                    <span className="size-2 rounded-[2px]" style={{ backgroundColor: DEFAULT_REGION_COLORS.inProgress }} />
                    Im Bau
                </dt>
                <dd className="text-right tabular-nums text-white">{format(inProgress)}</dd>
                <dt className="border-t border-white/10 pt-1 text-neutral-400">Gesamt</dt>
                <dd className="border-t border-white/10 pt-1 text-right font-semibold tabular-nums text-white">
                    {format(finished + inProgress)}
                </dd>
            </dl>
        </div>
    );
}

/**
 * Neue Regionen je Monat, aufgeteilt nach heutigem Status. Balken statt Linien:
 * es sind abgeschlossene Monatssummen, keine kontinuierliche Messgröße.
 */
export function ActivityChart({ data, currentYear }: { data: TimelineEntry[]; currentYear: number }) {
    const [metricKey, setMetricKey] = useState<ActivityMetric>("regions");
    const reduceMotion = useReducedMotion();
    const metric = ACTIVITY_METRICS[metricKey];

    const months = useMemo(() => continuousMonths(data), [data]);
    const chartData = useMemo(
        () =>
            months.map((t) => {
                const finished = metric.finished(t);
                return { month: t.month, finished, inProgress: Math.max(0, metric.total(t) - finished) };
            }),
        [months, metric],
    );

    // Ein Strich pro Jahr reicht als Orientierung; Monatsnamen würden bei über
    // 60 Spalten nur gestaucht.
    const yearTicks = months.filter((t) => t.month.endsWith("-01")).map((t) => t.month);
    const yearStart = `${currentYear}-01`;
    const lastMonth = months[months.length - 1]?.month;
    const showCurrentYear = !!lastMonth && lastMonth >= yearStart && months[0].month <= yearStart;

    if (months.length === 0) {
        return (
            <p className="py-16 text-center text-sm text-neutral-400">
                Sobald die ersten Regionen angelegt sind, erscheint hier ihr Verlauf.
            </p>
        );
    }

    return (
        <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-4 text-xs text-neutral-300">
                    <span className="flex items-center gap-1.5">
                        <span className="size-2.5 rounded-[2px]" style={{ backgroundColor: DEFAULT_REGION_COLORS.finished }} />
                        Fertig
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span className="size-2.5 rounded-[2px]" style={{ backgroundColor: DEFAULT_REGION_COLORS.inProgress }} />
                        Im Bau
                    </span>
                    {showCurrentYear && (
                        <span className="flex items-center gap-1.5 text-neutral-400">
                            <span className="h-2.5 w-4 rounded-[2px] bg-white/[0.08]" />
                            {currentYear}
                        </span>
                    )}
                </div>
                <SegmentedControl
                    label="Kennzahl des Verlaufs"
                    value={metricKey}
                    onChange={setMetricKey}
                    options={(Object.keys(ACTIVITY_METRICS) as ActivityMetric[]).map((key) => ({
                        key,
                        label: ACTIVITY_METRICS[key].label,
                        icon: ACTIVITY_METRICS[key].icon,
                    }))}
                />
            </div>

            <div
                className="mt-5"
                role="img"
                aria-label={`Neue ${metric.label} je Monat seit ${monthLabel(months[0].month)}, aufgeteilt in fertig und im Bau`}
            >
                <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={chartData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }} barCategoryGap="18%">
                        <CartesianGrid stroke={GRID_COLOR} vertical={false} />
                        {showCurrentYear && (
                            <ReferenceArea x1={yearStart} x2={lastMonth} fill="#ffffff" fillOpacity={0.04} ifOverflow="extendDomain" />
                        )}
                        <XAxis
                            dataKey="month"
                            ticks={yearTicks}
                            tickFormatter={(month: string) => month.slice(0, 4)}
                            tick={{ fill: AXIS_COLOR, fontSize: 12 }}
                            axisLine={{ stroke: GRID_COLOR }}
                            tickLine={false}
                            interval={0}
                        />
                        <YAxis
                            tick={{ fill: AXIS_COLOR, fontSize: 12 }}
                            tickFormatter={metric.axis}
                            axisLine={false}
                            tickLine={false}
                            allowDecimals={false}
                            width={metricKey === "area" ? 64 : 44}
                        />
                        <Tooltip
                            cursor={{ fill: "rgba(255,255,255,0.06)" }}
                            content={<ActivityTooltip format={metric.format} />}
                        />
                        <Bar
                            dataKey="finished"
                            stackId="status"
                            fill={DEFAULT_REGION_COLORS.finished}
                            isAnimationActive={!reduceMotion}
                            animationDuration={400}
                        />
                        <Bar
                            dataKey="inProgress"
                            stackId="status"
                            fill={DEFAULT_REGION_COLORS.inProgress}
                            radius={[2, 2, 0, 0]}
                            isAnimationActive={!reduceMotion}
                            animationDuration={400}
                        />
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
}
