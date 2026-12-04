import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import db from "@/db/drizzle";
import { region } from "@/db/schema";
import { requireMcAuth, type McAuthContext } from "@/lib/mcAuth";
import { fetchLandUseStats } from "@/lib/landuse";
import { fetchBuildingCount } from "@/lib/buildings";
import { closePolygon, polygonAreaSqm } from "@/lib/geo";
import { getErrorMessage } from "@/lib/errors";
import { geocodeRegionCenter } from "@/lib/regionGeocode";
import { scheduleRegionSync } from "@/lib/bte/autoSync";
import { invalidateRegionIndex } from "@/lib/regionIndex";
import { trialPlotConflicts } from "@/lib/trialPlots";

export const runtime = "nodejs";

const latLng = z.tuple([
    z.number().min(-90).max(90),
    z.number().min(-180).max(180),
]);

const bodySchema = z.object({
    polygon: z.array(latLng).min(3).max(1000),
    creatorUUID: z.uuid(),
    // Optional, used by the trial-plot system when a judge-approved trial build is transferred (type "plot", finished).
    type: z.enum(["default", "plot", "event"]).optional(),
    finished: z.boolean().optional(),
    description: z.string().max(2000).optional(),
    // `/maparea create` warns about active trial plots; the plugin repeats the request with force=true to confirm.
    force: z.boolean().optional(),
});

async function authOrThrow(req: NextRequest): Promise<McAuthContext | NextResponse> {
    try {
        return await requireMcAuth(req);
    } catch (res) {
        if (res instanceof Response) return res as NextResponse;
        throw res;
    }
}

/**
 * Create a region from a polygon supplied by an authenticated Minecraft
 * plugin. The plugin sends only the geometry and the player's UUID — every
 * other field (city, state, address, area, buildings, landuse) is filled in
 * server-side via reverse geocoding and Overpass, so command UX stays a
 * single `/maparea create` with no arguments.
 */
export async function POST(req: NextRequest) {
    const auth = await authOrThrow(req);
    if (auth instanceof NextResponse) return auth;

    let parsed: z.infer<typeof bodySchema>;
    try {
        parsed = bodySchema.parse(await req.json());
    } catch (e: unknown) {
        console.error("[region] invalid body:", getErrorMessage(e));
        return NextResponse.json({ error: "Invalid body" }, { status: 400 });
    }

    const polygon = closePolygon(parsed.polygon as [number, number][]);
    const area = polygonAreaSqm(polygon);

    if (!parsed.force && parsed.type !== "plot") {
        const trials = await trialPlotConflicts(polygon);
        if (trials.length > 0) {
            return NextResponse.json({ error: "TRIAL_PLOT_CONFLICT", trialPlots: trials }, { status: 409 });
        }
    }

    // Only the geocode (fast, ~100-300ms) blocks the plugin's response. Building
    // count and landuse are slow Overpass calls, so they run fire-and-forget and
    // backfill the row afterwards (buildings defaults to 0 in the schema).
    const meta = await geocodeRegionCenter(polygon);

    try {
        const inserted = await db
            .insert(region)
            .values({
                polygon,
                creatorUUID: parsed.creatorUUID,
                finished: parsed.finished ?? false,
                type: parsed.type ?? "default",
                description: parsed.description ?? "",
                address: meta.address,
                city: meta.city,
                state: meta.state,
                area: area.toFixed(2),
            })
            .returning({ id: region.id });

        const regionId = inserted[0].id;
        invalidateRegionIndex();

        // Fire-and-forget; never block the plugin's response on Overpass.
        fetchBuildingCount(polygon)
            .then(async (buildings) => {
                await db.update(region).set({ buildings }).where(eq(region.id, regionId));
                // The building count is part of the claim, so mirror it once it
                // lands — a no-op upstream if the value didn't change.
                scheduleRegionSync(regionId);
            })
            .catch((err) => console.error(`[region] building count failed for ${regionId}:`, getErrorMessage(err)));

        fetchLandUseStats(polygon)
            .then((landuse) => db.update(region).set({ landuse, landuseUpdatedAt: new Date() }).where(eq(region.id, regionId)))
            .catch((err) => console.error(`[region] landuse fetch failed for ${regionId}:`, getErrorMessage(err)));

        scheduleRegionSync(regionId);

        return NextResponse.json({ id: regionId }, { status: 201 });
    } catch (err) {
        console.error("[region] insert failed:", err);
        return NextResponse.json({ error: "insert failed" }, { status: 500 });
    }
}
