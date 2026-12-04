import { booleanIntersects, polygon as turfPolygon } from "@turf/turf";
import db from "@/db/drizzle";
import { region } from "@/db/schema";

/**
 * In-memory bounding-box index over all regions, refreshed at most once a minute.
 * Regions are stored as [lat, lng] rings; everything returned here is GeoJSON ([lng, lat]).
 * About 10k regions fit in a few MB, so no PostGIS is needed (BTE-Germany/bteg-trialplots docs/PLAN.md §10).
 */
type Entry = {
    id: string;
    type: "default" | "plot" | "event";
    finished: boolean;
    city: string;
    ring: [number, number][]; // [lng, lat], closed
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
};

const TTL_MS = 60_000;
let cache: { at: number; entries: Entry[] } | null = null;
let loading: Promise<Entry[]> | null = null;

function toEntry(r: { id: string; type: Entry["type"]; finished: boolean; city: string; polygon: [number, number][] }): Entry | null {
    if (!Array.isArray(r.polygon) || r.polygon.length < 3) return null;
    const ring = r.polygon.map(([lat, lng]) => [lng, lat] as [number, number]);
    const [fx, fy] = ring[0];
    const [lx, ly] = ring[ring.length - 1];
    if (fx !== lx || fy !== ly) ring.push([fx, fy]);
    if (ring.length < 4) return null;
    const xs = ring.map((p) => p[0]);
    const ys = ring.map((p) => p[1]);
    return { id: r.id, type: r.type, finished: r.finished, city: r.city, ring, minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
}

async function load(): Promise<Entry[]> {
    const rows = await db
        .select({ id: region.id, type: region.type, finished: region.finished, city: region.city, polygon: region.polygon })
        .from(region);
    return rows.map(toEntry).filter((e): e is Entry => e !== null);
}

export async function regionEntries(): Promise<Entry[]> {
    if (cache && Date.now() - cache.at < TTL_MS) return cache.entries;
    loading ??= load()
        .then((entries) => {
            cache = { at: Date.now(), entries };
            return entries;
        })
        .finally(() => {
            loading = null;
        });
    return loading;
}

/** Call after creating/updating/deleting a region so the next check sees it immediately. */
export function invalidateRegionIndex(): void {
    cache = null;
}

export async function intersectingRegions(ring: [number, number][]) {
    const xs = ring.map((p) => p[0]);
    const ys = ring.map((p) => p[1]);
    const [minX, minY, maxX, maxY] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    const query = turfPolygon([ring]);
    const out = [];
    for (const e of await regionEntries()) {
        if (e.maxX < minX || e.minX > maxX || e.maxY < minY || e.minY > maxY) continue;
        try {
            if (booleanIntersects(query, turfPolygon([e.ring]))) {
                out.push({ id: e.id, type: e.type, finished: e.finished, city: e.city, polygon: { type: "Polygon" as const, coordinates: [e.ring] } });
            }
        } catch {
            // invalid stored geometry: skip rather than fail the whole check
        }
    }
    return out;
}
