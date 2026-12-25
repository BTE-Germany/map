"use server";

import { requireRegionAccess } from "@/lib/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { removeRegion } from "@/lib/regionService";

/**
 * Delete a region. Allowed for the region's creator and for users with the
 * REGIONS_EDIT permission.
 */
export async function deleteRegion(regionId: string): Promise<{ success: true }> {
    await requireRegionAccess(regionId, PERMISSIONS.REGIONS_EDIT);
    await removeRegion(regionId);
    return { success: true };
}
