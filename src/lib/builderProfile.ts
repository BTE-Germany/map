import type { BuilderRegion } from "@/actions/builder/GetBuilderRegions";
import type { RegionListItem } from "@/components/region/RegionList";
import type { LandUseStats } from "@/db/schema";
import { placeLabel } from "@/lib/regionMeta";
import { scoreRegion, type PlayerScore } from "@/lib/scoring";

/** Platz in der Gesamtwertung nach einer Kennzahl, `null` ohne Wertung. */
export function getMetricRank(
    ranking: PlayerScore[],
    uuid: string,
    getValue: (player: PlayerScore) => number,
) {
    const sorted = [...ranking]
        .filter((player) => getValue(player) > 0)
        .sort((a, b) => getValue(b) - getValue(a));
    const index = sorted.findIndex((player) => player.uuid.toLowerCase() === uuid);
    return index >= 0 ? index + 1 : null;
}

/** Fasst alle Regionen, an denen jemand beteiligt ist, zum Builderprofil zusammen. */
export function summarizeBuilderRegions(builderUuid: string, regions: BuilderRegion[]) {
    const stateMap = new Map<string, { count: number; area: number }>();
    const typeMap = new Map<BuilderRegion["type"], number>();
    const landuseTotals: LandUseStats = {
        residential: 0,
        industrial: 0,
        park: 0,
        farmland: 0,
        forest: 0,
        water: 0,
    };

    let totalPoints = 0;
    let projectArea = 0;
    let projectBuildings = 0;
    let finishedRegions = 0;
    let createdRegions = 0;
    let contributedRegions = 0;
    let regionsWithLanduse = 0;
    let teamRegions = 0;
    let firstActivity: Date | null = null;
    let latestActivity: Date | null = null;
    let largestRegion: BuilderRegion | null = null;
    const list: RegionListItem[] = [];

    for (const region of regions) {
        const area = parseFloat(region.area ?? "0") || 0;
        const buildings = region.buildings ?? 0;
        const regionScore = scoreRegion({
            ...region,
            area,
            buildings,
            landuse: region.landuse ?? null,
            builders: region.builders ?? [],
        });
        const points = regionScore.team.some((uuid) => uuid.toLowerCase() === builderUuid)
            ? regionScore.perBuilder
            : 0;
        const isCreator = region.creatorUUID.toLowerCase() === builderUuid;

        totalPoints += points;
        projectArea += area;
        projectBuildings += buildings;
        if (region.finished) finishedRegions += 1;
        if (isCreator) createdRegions += 1;
        else contributedRegions += 1;
        if (regionScore.team.length > 1) teamRegions += 1;

        if (region.createdAt && (!firstActivity || region.createdAt < firstActivity)) {
            firstActivity = region.createdAt;
        }
        if (!latestActivity || region.modifiedAt > latestActivity) {
            latestActivity = region.modifiedAt;
        }
        if (!largestRegion || area > (parseFloat(largestRegion.area ?? "0") || 0)) {
            largestRegion = region;
        }

        const stateKey = region.state || "—";
        const state = stateMap.get(stateKey) ?? { count: 0, area: 0 };
        state.count += 1;
        state.area += area;
        stateMap.set(stateKey, state);
        typeMap.set(region.type, (typeMap.get(region.type) ?? 0) + 1);

        if (region.landuse) {
            regionsWithLanduse += 1;
            for (const key of Object.keys(landuseTotals) as (keyof LandUseStats)[]) {
                landuseTotals[key] += region.landuse[key] ?? 0;
            }
        }

        list.push({
            id: region.id,
            address: region.address,
            place: placeLabel(region.city, region.state),
            area,
            buildings,
            points,
            finished: region.finished,
            type: region.type,
            role: isCreator ? "creator" : "builder",
            date: region.modifiedAt.toISOString(),
        });
    }

    const states = Array.from(stateMap.entries())
        .map(([state, values]) => ({ state, ...values }))
        .sort((a, b) => b.area - a.area);
    const types = Array.from(typeMap.entries())
        .map(([type, count]) => ({ type, count }))
        .sort((a, b) => b.count - a.count);
    return {
        totalPoints,
        projectArea,
        projectBuildings,
        finishedRegions,
        createdRegions,
        contributedRegions,
        teamRegions,
        firstActivity,
        latestActivity,
        largestRegion,
        states,
        types,
        landuse: landuseTotals,
        landuseCoverage: regions.length > 0 ? regionsWithLanduse / regions.length : 0,
        list,
    };
}

export type BuilderSummary = ReturnType<typeof summarizeBuilderRegions>;
