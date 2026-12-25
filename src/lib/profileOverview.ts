import type { ProfileOverviewData } from "@/components/profile/ProfileOverview";
import type { RegionListItem } from "@/components/region/RegionList";
import { regionsToCreatorGeoJSON } from "@/lib/regionGeo";
import { placeLabel, type RegionType } from "@/lib/regionMeta";

export interface OwnRegion {
    id: string;
    address: string;
    city: string;
    state: string;
    area: string | number;
    buildings: number;
    finished: boolean;
    type: RegionType;
    polygon: [number, number][];
    createdAt: Date | null;
    modifiedAt: Date;
}

const RECENT_COUNT = 5;

/** Nur was die Liste zeigt: Polygone und Beschreibungen bleiben auf dem Server. */
export function toListItem(region: OwnRegion, date: Date | null): RegionListItem {
    return {
        id: region.id,
        address: region.address,
        place: placeLabel(region.city, region.state),
        area: Number(region.area) || 0,
        buildings: region.buildings ?? 0,
        finished: region.finished,
        type: region.type,
        date: date?.toISOString() ?? null,
    };
}

/**
 * Alle Zahlen der Profilübersicht aus den ohnehin geladenen Regionen. Eigene
 * Aggregat-Abfragen wären nur weitere Durchläufe über dieselben Zeilen.
 */
export function buildProfileOverview(regions: OwnRegion[]): ProfileOverviewData {
    const states = new Map<string, { count: number; area: number }>();
    const types = new Map<string, number>();
    let finishedRegions = 0;
    let finishedArea = 0;
    let totalArea = 0;
    let totalBuildings = 0;

    for (const region of regions) {
        const area = Number(region.area) || 0;
        totalArea += area;
        totalBuildings += region.buildings ?? 0;
        if (region.finished) {
            finishedRegions += 1;
            finishedArea += area;
        }
        types.set(region.type, (types.get(region.type) ?? 0) + 1);
        const state = states.get(region.state) ?? { count: 0, area: 0 };
        state.count += 1;
        state.area += area;
        states.set(region.state, state);
    }

    return {
        totalRegions: regions.length,
        finishedRegions,
        finishedArea,
        totalArea,
        totalBuildings,
        types: [...types].map(([type, count]) => ({ type, count })),
        states: [...states].map(([state, values]) => ({ state, ...values })),
        recent: [...regions]
            .sort((a, b) => b.modifiedAt.getTime() - a.modifiedAt.getTime())
            .slice(0, RECENT_COUNT)
            .map((region) => toListItem(region, region.modifiedAt)),
        geoJSON: regionsToCreatorGeoJSON(regions),
    };
}
