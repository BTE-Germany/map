import type { LandUseStats, region } from "@/db/schema";
import { aggregatePlayerScores, type PlayerScore, type ScoringRegion } from "@/lib/scoring";
import { aggregateStateStats, type StateStats } from "@/lib/stateStats";

/** The region columns the statistics read. Everything else (notably the polygon) stays in the DB. */
export interface GlobalStatsRegion {
    id: string;
    finished: boolean;
    area: string;
    buildings: number;
    creatorUUID: string;
    builders: string[] | null;
    state: string;
    type: (typeof region.$inferSelect)["type"];
    createdAt: Date | null;
    landuse: LandUseStats | null;
    address: string;
    city: string;
}

export interface GlobalStats {
    totals: {
        regions: number;
        finished: number;
        inProgress: number;
        totalArea: number;
        finishedArea: number;
        buildings: number;
        finishedBuildings: number;
        uniqueBuilders: number;
    };
    /** Auswertung je Bundesland — speist die Heatmap-Karte. */
    states: StateStats[];
    byType: Array<{
        type: string;
        count: number;
        totalArea: number;
        buildings: number;
    }>;
    timeline: Array<{
        month: string;
        created: number;
        finished: number;
        buildings: number;
        finishedBuildings: number;
        area: number;
        finishedArea: number;
    }>;
    landuse: LandUseStats;
    landuseCoverage: number;
    topRegions: Array<{
        id: string;
        address: string;
        city: string;
        state: string;
        area: number;
        buildings: number;
        type: string;
        finished: boolean;
    }>;
    ranking: PlayerScore[];
    /** When these numbers were computed (ISO 8601). */
    generatedAt: string;
    /** Zuwachs im laufenden Kalenderjahr (nach Erstelldatum der Region, Zeitzone Europe/Berlin). */
    yearToDate: {
        year: number;
        regions: number;
        buildings: number;
        area: number;
        /** Gleicher Zeitraum im Vorjahr (1. Januar bis heutiger Kalendertag), zum Vergleich. */
        previous: {
            regions: number;
            buildings: number;
            area: number;
        };
    };
}

// Liefert das Datum als "YYYY-MM-DD" in deutscher Ortszeit, damit der Jahreswechsel
// nicht von der Zeitzone des Servers abhängt.
const berlinDateFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
});

/** Aggregates every statistic shown on /stats from the raw region rows. */
export function computeGlobalStats(all: GlobalStatsRegion[], now: Date = new Date()): GlobalStats {

    const totals = {
        regions: all.length,
        finished: all.filter((r) => r.finished).length,
        inProgress: all.filter((r) => !r.finished).length,
        totalArea: 0,
        finishedArea: 0,
        buildings: 0,
        finishedBuildings: 0,
        uniqueBuilders: 0,
    };

    const builderSet = new Set<string>();

    const typeMap = new Map<
        string,
        { count: number; totalArea: number; buildings: number }
    >();
    const timelineMap = new Map<
        string,
        {
            created: number;
            finished: number;
            buildings: number;
            finishedBuildings: number;
            area: number;
            finishedArea: number;
        }
    >();

    const landuseTotals: LandUseStats = {
        forest: 0,
        water: 0,
        farmland: 0,
        residential: 0,
        industrial: 0,
        park: 0,
    };
    let regionsWithLanduse = 0;

    const today = berlinDateFormatter.format(now);
    const currentYear = Number(today.slice(0, 4));
    const todayMonthDay = today.slice(5);
    const yearToDate: GlobalStats["yearToDate"] = {
        year: currentYear,
        regions: 0,
        buildings: 0,
        area: 0,
        previous: { regions: 0, buildings: 0, area: 0 },
    };

    for (const r of all) {
        const area = parseFloat(r.area ?? "0") || 0;
        const buildingCount = r.buildings ?? 0;
        totals.totalArea += area;
        if (r.finished) {
            totals.finishedArea += area;
            totals.finishedBuildings += buildingCount;
        }
        totals.buildings += buildingCount;

        builderSet.add(r.creatorUUID);
        for (const uuid of r.builders ?? []) {
            if (uuid) builderSet.add(uuid);
        }

        if (!typeMap.has(r.type)) {
            typeMap.set(r.type, { count: 0, totalArea: 0, buildings: 0 });
        }
        const typeStats = typeMap.get(r.type)!;
        typeStats.count += 1;
        typeStats.totalArea += area;
        typeStats.buildings += buildingCount;

        if (r.createdAt) {
            // Same calendar as the year-to-date figures, so a region made on New
            // Year's Eve lands in the same year in the chart and in the summary.
            const created = berlinDateFormatter.format(new Date(r.createdAt));
            const monthKey = created.slice(0, 7);
            if (!timelineMap.has(monthKey)) {
                timelineMap.set(monthKey, {
                    created: 0,
                    finished: 0,
                    buildings: 0,
                    finishedBuildings: 0,
                    area: 0,
                    finishedArea: 0,
                });
            }
            const t = timelineMap.get(monthKey)!;
            t.created += 1;
            t.buildings += buildingCount;
            t.area += area;
            if (r.finished) {
                t.finished += 1;
                t.finishedBuildings += buildingCount;
                t.finishedArea += area;
            }

            const createdYear = Number(created.slice(0, 4));
            const bucket =
                createdYear === currentYear
                    ? yearToDate
                    : createdYear === currentYear - 1 && created.slice(5) <= todayMonthDay
                      ? yearToDate.previous
                      : null;
            if (bucket) {
                bucket.regions += 1;
                bucket.buildings += buildingCount;
                bucket.area += area;
            }
        }

        if (r.landuse) {
            regionsWithLanduse += 1;
            for (const key of Object.keys(landuseTotals) as (keyof LandUseStats)[]) {
                landuseTotals[key] += r.landuse[key] ?? 0;
            }
        }
    }

    totals.uniqueBuilders = builderSet.size;

    const byType = Array.from(typeMap.entries())
        .map(([type, values]) => ({ type, ...values }))
        .sort((a, b) => b.count - a.count);

    const timeline = Array.from(timelineMap.entries())
        .map(([month, v]) => ({ month, ...v }))
        .sort((a, b) => a.month.localeCompare(b.month));

    const topRegions = [...all]
        .sort((a, b) => parseFloat(b.area ?? "0") - parseFloat(a.area ?? "0"))
        .slice(0, 8)
        .map((r) => ({
            id: r.id,
            address: r.address ?? "",
            city: r.city,
            state: r.state,
            area: parseFloat(r.area ?? "0") || 0,
            buildings: r.buildings ?? 0,
            type: r.type,
            finished: r.finished,
        }));

    const scoringRegions: ScoringRegion[] = all.map((r) => ({
        id: r.id,
        area: r.area,
        buildings: r.buildings,
        type: r.type,
        finished: r.finished,
        landuse: r.landuse ?? null,
        creatorUUID: r.creatorUUID,
        builders: r.builders ?? [],
    }));

    const states = aggregateStateStats(
        all.map((r, i) => ({ ...scoringRegions[i], state: r.state, city: r.city })),
    );

    // Alle Spieler mit Punkten > 0 zurückgeben — der Client sortiert / limitiert
    // dann je nach Ranking-Metrik (Punkte / Fläche / Gebäude).
    const ranking = aggregatePlayerScores(scoringRegions);

    const landuseCoverage = totals.regions > 0 ? regionsWithLanduse / totals.regions : 0;

    return {
        totals,
        states,
        byType,
        timeline,
        landuse: landuseTotals,
        landuseCoverage,
        topRegions,
        ranking,
        generatedAt: now.toISOString(),
        yearToDate,
    };
}
