"use server"

import db from "@/db/drizzle";
import { region } from "@/db/schema";
import { computeGlobalStats, type GlobalStats } from "@/lib/globalStats";

export type { GlobalStats };

export async function getGlobalStats(): Promise<GlobalStats> {
    // Select only the columns the aggregation/scoring actually reads. In
    // particular this drops the heavy `polygon` JSON (never used here), which is
    // by far the largest column, from the wire for every region.
    const all = await db!
        .select({
            id: region.id,
            finished: region.finished,
            area: region.area,
            buildings: region.buildings,
            creatorUUID: region.creatorUUID,
            builders: region.builders,
            state: region.state,
            type: region.type,
            createdAt: region.createdAt,
            landuse: region.landuse,
            address: region.address,
            city: region.city,
        })
        .from(region);

    return computeGlobalStats(all);
}
