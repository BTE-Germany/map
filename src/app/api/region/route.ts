import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireMcAuth, type McAuthContext } from "@/lib/mcAuth";
import { closePolygon } from "@/lib/geo";
import { getErrorMessage } from "@/lib/errors";
import { insertRegion } from "@/lib/regionService";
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

    if (!parsed.force && parsed.type !== "plot") {
        const trials = await trialPlotConflicts(polygon);
        if (trials.length > 0) {
            return NextResponse.json({ error: "TRIAL_PLOT_CONFLICT", trialPlots: trials }, { status: 409 });
        }
    }

    try {
        const created = await insertRegion({
            polygon,
            creatorUUID: parsed.creatorUUID,
            type: parsed.type,
            finished: parsed.finished,
            description: parsed.description,
        });
        return NextResponse.json({ id: created.id }, { status: 201 });
    } catch (err) {
        console.error("[region] insert failed:", err);
        return NextResponse.json({ error: "insert failed" }, { status: 500 });
    }
}
