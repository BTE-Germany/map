"use server";

import { assertUuid, requirePermission } from "@/lib/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { insertRegion, MAX_POLYGON_POINTS } from "@/lib/regionService";

export interface CreateRegionInput {
    /** Polygon vertices in the DB format `[lat, lng][]`. */
    polygon: [number, number][];
    creatorUUID: string;
    type: "default" | "plot" | "event";
    finished: boolean;
}

function isValidLatLng(point: unknown): point is [number, number] {
    return (
        Array.isArray(point) &&
        point.length === 2 &&
        typeof point[0] === "number" &&
        typeof point[1] === "number" &&
        Number.isFinite(point[0]) &&
        Number.isFinite(point[1]) &&
        point[0] >= -90 &&
        point[0] <= 90 &&
        point[1] >= -180 &&
        point[1] <= 180
    );
}

/**
 * Create a region from the admin panel. Mirrors the plugin's POST /api/region
 * flow: the caller supplies only the geometry, creator, type and status —
 * city, state, address and area are derived server-side via reverse geocoding
 * and turf, while the slow Overpass calls (buildings, landuse) run
 * fire-and-forget and backfill the row afterwards.
 *
 * Requires the REGIONS_EDIT permission (the same guard the edit/transfer/delete
 * admin actions use).
 */
export async function createRegionByAdmin(input: CreateRegionInput): Promise<{ id: string }> {
    await requirePermission(PERMISSIONS.REGIONS_EDIT);

    const creatorUUID = assertUuid(input.creatorUUID, "Creator-UUID");

    if (!Array.isArray(input.polygon) || input.polygon.length < 3) {
        throw new Error("Das Polygon muss mindestens 3 Punkte haben.");
    }
    if (input.polygon.length > MAX_POLYGON_POINTS) {
        throw new Error(`Das Polygon darf höchstens ${MAX_POLYGON_POINTS} Punkte haben.`);
    }
    if (!input.polygon.every(isValidLatLng)) {
        throw new Error("Ungültige Polygon-Koordinaten.");
    }
    if (!["default", "plot", "event"].includes(input.type)) {
        throw new Error("Ungültiger Regionstyp.");
    }

    const created = await insertRegion({
        polygon: input.polygon,
        creatorUUID,
        type: input.type,
        finished: input.finished,
    });

    return { id: created.id };
}
