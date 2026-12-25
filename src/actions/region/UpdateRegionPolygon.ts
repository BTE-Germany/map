"use server";

import { requireRegionAccess } from "@/lib/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { MAX_POLYGON_POINTS, saveRegionPolygon } from "@/lib/regionService";

/** Rejects polygons with out-of-range or non-finite coordinates. */
function assertValidPolygon(polygon: [number, number][]): void {
    if (polygon.length < 3 || polygon.length > MAX_POLYGON_POINTS) {
        throw new Error("Ungültiges Polygon.");
    }
    for (const [lat, lng] of polygon) {
        if (
            !Number.isFinite(lat) ||
            !Number.isFinite(lng) ||
            lat < -90 || lat > 90 ||
            lng < -180 || lng > 180
        ) {
            throw new Error("Ungültige Koordinaten im Polygon.");
        }
    }
}

export async function updateRegionPolygon(regionId: string, polygon: [number, number][]) {
    await requireRegionAccess(regionId, PERMISSIONS.REGIONS_EDIT);
    assertValidPolygon(polygon);

    await saveRegionPolygon(regionId, polygon);

    return { success: true };
}
