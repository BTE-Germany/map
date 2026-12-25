import { eq } from "drizzle-orm";
import db from "@/db/drizzle";
import { bteSyncState, region, regionImage } from "@/db/schema";
import { scheduleRegionDeletion, scheduleRegionSync } from "@/lib/bte/autoSync";
import { getSyncState } from "@/lib/bte/sync";
import { fetchBuildingCount } from "@/lib/buildings";
import { getErrorMessage } from "@/lib/errors";
import { closePolygon, polygonAreaSqm } from "@/lib/geo";
import { fetchLandUseStats } from "@/lib/landuse";
import { geocodeRegionCenter } from "@/lib/regionGeocode";
import { invalidateRegionIndex } from "@/lib/regionIndex";
import { deleteObject } from "@/lib/s3";

/**
 * Creating, reshaping and deleting regions, shared by the server actions (website), the server plugin's API and the
 * Pantograph mod's API. Who may do it is up to the caller: nothing in here checks permissions.
 */

export type RegionRow = typeof region.$inferSelect;

export const MAX_POLYGON_POINTS = 1000;
/** As the edit dialogs on the website allow. */
export const MAX_DESCRIPTION = 500;

export interface NewRegion {
    /** Vertices as stored: `[lat, lng][]`, open or closed. */
    polygon: [number, number][];
    creatorUUID: string;
    type?: RegionRow["type"];
    finished?: boolean;
    description?: string;
}

/**
 * Stores a new region. City, state and address come from the geocoder (fast, so the caller waits for it); buildings and
 * land use from Overpass, which is slow: they are filled in afterwards.
 */
export async function insertRegion(input: NewRegion): Promise<RegionRow> {
    const polygon = closePolygon(input.polygon);
    const area = polygonAreaSqm(polygon);
    const meta = await geocodeRegionCenter(polygon);

    const [created] = await db
        .insert(region)
        .values({
            polygon,
            creatorUUID: input.creatorUUID,
            finished: input.finished ?? false,
            type: input.type ?? "default",
            description: input.description ?? "",
            address: meta.address,
            city: meta.city,
            state: meta.state,
            area: area.toFixed(2),
        })
        .returning();
    invalidateRegionIndex();

    refreshOverpassData(created.id, polygon);
    scheduleRegionSync(created.id);
    return created;
}

/** Gives a region a new shape. Its area is updated at once, buildings and land use are counted again afterwards. */
export async function saveRegionPolygon(regionId: string, polygon: [number, number][]): Promise<void> {
    const closed = closePolygon(polygon);

    // The area follows straight from the geometry, so it is recomputed here
    // rather than left to a background job — otherwise a resized region keeps
    // reporting the size of its previous shape.
    const area = polygonAreaSqm(closed);

    // Save polygon + area immediately, clear stale landuse + buildings so the UI
    // shows "wird neu berechnet" while the background jobs run.
    await db
        .update(region)
        .set({ polygon: closed, area: area.toFixed(2), landuse: null, landuseUpdatedAt: null, buildings: 0 })
        .where(eq(region.id, regionId));
    invalidateRegionIndex();

    refreshOverpassData(regionId, closed);
    scheduleRegionSync(regionId);
}

/**
 * Deletes a region. The DB rows (region + its image rows) are removed atomically; the S3 objects are deleted afterwards
 * on a best-effort basis so a storage hiccup never leaves the database inconsistent.
 */
export async function removeRegion(regionId: string): Promise<void> {
    const images = await db
        .select({ id: regionImage.id, s3Key: regionImage.s3Key })
        .from(regionImage)
        .where(eq(regionImage.regionId, regionId));

    // Read the mirrored claim id before the state row goes away — it's the
    // fallback for removing the claim if the externalId lookup ever misses.
    const claimId = (await getSyncState(regionId))?.claimId ?? null;

    await db.transaction(async (tx) => {
        await tx.delete(regionImage).where(eq(regionImage.regionId, regionId));
        await tx.delete(bteSyncState).where(eq(bteSyncState.regionId, regionId));
        await tx.delete(region).where(eq(region.id, regionId));
    });
    invalidateRegionIndex();

    scheduleRegionDeletion(regionId, claimId);

    await Promise.allSettled(
        images.map((img) =>
            deleteObject(img.s3Key).catch((err) =>
                console.error(`[region] S3 delete failed for ${img.s3Key}:`, getErrorMessage(err)),
            ),
        ),
    );
}

/** Counts buildings and land use in the background; never blocks the caller on Overpass. */
function refreshOverpassData(regionId: string, polygon: [number, number][]): void {
    // Only apply a result if the polygon still is the one it was computed for —
    // otherwise a slower recalculation from an earlier edit could clobber a newer one.
    const applyIfUnchanged = async (set: Partial<typeof region.$inferInsert>) => {
        const current = await db
            .select({ polygon: region.polygon })
            .from(region)
            .where(eq(region.id, regionId))
            .limit(1)
            .then((r) => r[0]);
        if (current && JSON.stringify(current.polygon) === JSON.stringify(polygon)) {
            await db.update(region).set(set).where(eq(region.id, regionId));
        }
    };

    fetchBuildingCount(polygon)
        .then(async (buildings) => {
            await applyIfUnchanged({ buildings });
            // The building count is part of the claim, so mirror it once it
            // lands — a no-op upstream if the value didn't change.
            scheduleRegionSync(regionId);
        })
        .catch((err) => console.error(`[region] building count failed for ${regionId}:`, getErrorMessage(err)));

    fetchLandUseStats(polygon)
        .then((landuse) => applyIfUnchanged({ landuse, landuseUpdatedAt: new Date() }))
        .catch((err) => console.error(`[region] landuse fetch failed for ${regionId}:`, getErrorMessage(err)));
}
