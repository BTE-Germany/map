import { NextResponse } from "next/server";
import { ModApiError, modRoute, NO_STORE, requireModUser } from "@/lib/modAuth";
import { checkedPolygon, createBody, parseBody, refuseTrialPlots, regionDetails, regionList } from "@/lib/modRegions";
import { insertRegion } from "@/lib/regionService";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** All regions, for drawing them. The mod asks every few minutes, mostly to hear that nothing changed. */
export function GET(req: Request) {
    return modRoute(async () => {
        const { body, gzipped, etag } = await regionList();
        const headers = { ETag: etag, "Cache-Control": "public, no-cache", Vary: "Accept-Encoding" };
        // A proxy that compresses the answer marks the tag as weak.
        const known = (req.headers.get("if-none-match") ?? "").split(",").map((t) => t.trim().replace(/^W\//, ""));
        if (known.includes(etag)) return new Response(null, { status: 304, headers });
        const answer = { ...headers, "Content-Type": "application/json" };
        return /\bgzip\b/.test(req.headers.get("accept-encoding") ?? "")
            ? new Response(gzipped, { headers: { ...answer, "Content-Encoding": "gzip" } })
            : new Response(body, { headers: answer });
    });
}

/** Creates a region for the logged-in player, as `/maparea create` does on the server. */
export function POST(req: Request) {
    return modRoute(async () => {
        const user = await requireModUser(req);
        if (!user.userUuid) throw new ModApiError(403, "MINECRAFT_NOT_LINKED");
        const body = await parseBody(req, createBody);
        const polygon = checkedPolygon(body.polygon);
        await refuseTrialPlots(polygon, body.force);

        const created = await insertRegion({ polygon, creatorUUID: user.userUuid });
        return NextResponse.json(await regionDetails(created, user), { status: 201, headers: NO_STORE });
    });
}
