import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import db from "@/db/drizzle";
import { region } from "@/db/schema";
import { scheduleRegionSync } from "@/lib/bte/autoSync";
import { ModApiError, modRoute, modUser, NO_STORE, requireModUser } from "@/lib/modAuth";
import { checkedPolygon, findRegion, mayEdit, parseBody, patchBody, refuseTrialPlots, regionDetails } from "@/lib/modRegions";
import { invalidateRegionIndex } from "@/lib/regionIndex";
import { removeRegion, saveRegionPolygon } from "@/lib/regionService";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

/** The region, if the logged-in user may change it. */
async function editable(req: Request, { params }: Context) {
    const user = await requireModUser(req);
    const row = await findRegion((await params).id);
    if (!mayEdit(user, row)) throw new ModApiError(403, "FORBIDDEN");
    return { user, row };
}

/** One region with everything the website shows about it. Works without a login; with one, `canEdit` is right. */
export function GET(req: Request, context: Context) {
    return modRoute(async () => {
        const user = await modUser(req);
        const row = await findRegion((await context.params).id);
        return NextResponse.json(await regionDetails(row, user), { headers: NO_STORE });
    });
}

/** Changes the shape, the progress or the description; what the body leaves out stays as it is. */
export function PATCH(req: Request, context: Context) {
    return modRoute(async () => {
        const { user, row } = await editable(req, context);
        const { polygon, finished, description, force } = await parseBody(req, patchBody);

        const shape = polygon && checkedPolygon(polygon);
        if (shape) await refuseTrialPlots(shape, force);

        if (finished !== undefined || description !== undefined) {
            await db.update(region).set({ finished, description }).where(eq(region.id, row.id));
            invalidateRegionIndex();
            scheduleRegionSync(row.id);
        }
        if (shape) await saveRegionPolygon(row.id, shape);

        return NextResponse.json(await regionDetails(await findRegion(row.id), user), { headers: NO_STORE });
    });
}

export function DELETE(req: Request, context: Context) {
    return modRoute(async () => {
        const { row } = await editable(req, context);
        await removeRegion(row.id);
        return new Response(null, { status: 204, headers: NO_STORE });
    });
}
