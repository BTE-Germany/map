import { createHash } from "crypto";
import { promisify } from "util";
import { gzip } from "zlib";
import * as turf from "@turf/turf";
import { eq } from "drizzle-orm";
import { z } from "zod";
import getUser from "@/actions/minecraft/user";
import db from "@/db/drizzle";
import { region } from "@/db/schema";
import { closePolygon, polygonAreaSqm } from "@/lib/geo";
import { regionAccess, type SessionContext } from "@/lib/guards";
import { ModApiError } from "@/lib/modAuth";
import { PERMISSIONS } from "@/lib/permissions";
import { regionEntries } from "@/lib/regionIndex";
import { MAX_DESCRIPTION, MAX_POLYGON_POINTS, type RegionRow } from "@/lib/regionService";
import { trialPlotConflicts } from "@/lib/trialPlots";

/** What the Pantograph mod reads and writes of regions. See docs/PANTOGRAPH_MOD.md. */

const point = z.tuple([z.number().min(-90).max(90), z.number().min(-180).max(180)]);
const polygon = z.array(point).min(3).max(MAX_POLYGON_POINTS);

export const createBody = z.object({
    polygon,
    /** Create it although someone is building a trial plot there. */
    force: z.boolean().optional(),
});

export const patchBody = z
    .object({
        polygon: polygon.optional(),
        finished: z.boolean().optional(),
        description: z.string().max(MAX_DESCRIPTION).optional(),
        force: z.boolean().optional(),
    })
    .refine((b) => b.polygon !== undefined || b.finished !== undefined || b.description !== undefined);

export async function parseBody<T>(req: Request, schema: z.ZodType<T>): Promise<T> {
    const body = await req.json().catch(() => undefined);
    const parsed = schema.safeParse(body);
    if (!parsed.success) throw new ModApiError(400, "INVALID_BODY");
    return parsed.data;
}

/**
 * The polygon as it is stored: closed, without repeated points. Refuses shapes that cross themselves, which have no
 * proper area and which the overlap checks can't handle.
 */
export function checkedPolygon(points: [number, number][]): [number, number][] {
    const distinct = points.filter((p, i) => i === 0 || p[0] !== points[i - 1][0] || p[1] !== points[i - 1][1]);
    const closed = closePolygon(distinct);
    // Three different corners and the closing point.
    if (closed.length < 4) throw new ModApiError(400, "INVALID_POLYGON");
    const ring = closed.map(([lat, lng]) => [lng, lat]);
    // Before the area: the halves of a bow tie cancel each other out. A triangle can't cross itself.
    if (closed.length > 4 && turf.kinks(turf.polygon([ring])).features.length > 0) {
        throw new ModApiError(400, "SELF_INTERSECTING");
    }
    if (polygonAreaSqm(closed) < 1) throw new ModApiError(400, "INVALID_POLYGON");
    return closed;
}

export async function refuseTrialPlots(ring: [number, number][], force: boolean | undefined): Promise<void> {
    if (force) return;
    const trialPlots = await trialPlotConflicts(ring);
    if (trialPlots.length > 0) throw new ModApiError(409, "TRIAL_PLOT_CONFLICT", { trialPlots });
}

export async function findRegion(id: string): Promise<RegionRow> {
    if (!z.uuid().safeParse(id).success) throw new ModApiError(404, "NOT_FOUND");
    const [row] = await db.select().from(region).where(eq(region.id, id)).limit(1);
    if (!row) throw new ModApiError(404, "NOT_FOUND");
    return row;
}

/** As on the website: a region's creator may change it, and whoever has REGIONS_EDIT. */
export function mayEdit(user: SessionContext | null, row: RegionRow): boolean {
    if (!user) return false;
    const access = regionAccess(user, row.creatorUUID, PERMISSIONS.REGIONS_EDIT);
    return access.isCreator || access.isAdmin;
}

export async function regionDetails(row: RegionRow, user: SessionContext | null) {
    const [creator, ...builders] = await Promise.all(
        [row.creatorUUID, ...(row.builders ?? []).filter((b) => b !== row.creatorUUID)].map(
            async (uuid) => (await getUser(uuid))?.username ?? null,
        ),
    );
    return {
        id: row.id,
        type: row.type,
        finished: row.finished,
        city: row.city,
        state: row.state,
        address: row.address,
        area: Number(row.area),
        buildings: row.buildings,
        description: row.description ?? "",
        creator,
        builders: builders.filter((name): name is string => name !== null),
        polygon: row.polygon,
        canEdit: mayEdit(user, row),
    };
}

// The index hands out the same array until it reloads, so the list is only written and hashed again then.
type RegionList = { of: unknown; body: string; gzipped: Buffer<ArrayBuffer>; etag: string };
let list: RegionList | null = null;

/** Every region with what the map needs to draw it. No players: who built what is only told region by region. */
export async function regionList(): Promise<RegionList> {
    const entries = await regionEntries();
    if (list?.of !== entries) {
        const body = JSON.stringify({
            regions: entries.map((e) => ({
                id: e.id,
                type: e.type,
                finished: e.finished,
                city: e.city,
                // About a centimetre; without the closing point.
                polygon: e.ring.slice(0, -1).map(([lng, lat]) => [round7(lat), round7(lng)]),
            })),
        });
        // Next.js doesn't compress what route handlers answer, and the list is some megabytes long.
        const gzipped = Buffer.from(await promisify(gzip)(body));
        list = { of: entries, body, gzipped, etag: `"${createHash("sha256").update(body).digest("base64url").slice(0, 27)}"` };
    }
    return list;
}

function round7(degrees: number): number {
    return Math.round(degrees * 1e7) / 1e7;
}
