import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireMcAuth, type McAuthContext } from "@/lib/mcAuth";
import { intersectingRegions } from "@/lib/regionIndex";

export const runtime = "nodejs";

const lngLat = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);
const bodySchema = z.object({
    type: z.literal("Polygon"),
    coordinates: z.array(z.array(lngLat).min(4).max(1000)).min(1).max(1),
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
 * Overlap check for the BTE Germany trial-plot system (bewerben.bte-germany.de).
 * Body: GeoJSON Polygon ([lng, lat]). Returns all regions that intersect it:
 * [{ id, type, finished, city, polygon: GeoJSON Polygon }].
 * Auth: the same per-server bearer tokens as the Minecraft plugins (mc_servers / MC_API_TOKENS).
 */
export async function POST(req: NextRequest) {
    const auth = await authOrThrow(req);
    if (auth instanceof NextResponse) return auth;
    let parsed: z.infer<typeof bodySchema>;
    try {
        parsed = bodySchema.parse(await req.json());
    } catch {
        return NextResponse.json({ error: "Invalid body: GeoJSON Polygon expected" }, { status: 400 });
    }
    const ring = parsed.coordinates[0] as [number, number][];
    return NextResponse.json(await intersectingRegions(ring));
}
