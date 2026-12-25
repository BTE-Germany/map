"use server"

import { region } from "@/db/schema";
import db from "@/db/drizzle";
import { and, count, desc, eq, isNotNull, isNull, sql, sum } from "drizzle-orm";
import { regionsToCreatorGeoJSON, type RegionGeoJSON } from "@/lib/regionGeo";

export interface AdminRegionListItem {
    id: string;
    address: string;
    city: string;
    state: string;
    type: "default" | "plot" | "event";
    description: string | null;
    finished: boolean;
    buildings: number;
    area: string;
    creatorUUID: string;
    builders: string[] | null;
    createdAt: Date | null;
}

/**
 * Spalten, die die Admin-Regionsliste tatsächlich anzeigt oder in den
 * Bearbeiten-Dialog reicht. Bewusst ohne `polygon` und `landuse`: beides ist
 * JSON in Größenordnungen, die bei mehreren tausend Regionen die Antwort
 * dominieren — und beides wandert, weil die Tabelle eine Client-Komponente ist,
 * sonst komplett mit in den RSC-Payload des Browsers, ohne je gelesen zu werden.
 */
export async function getRegionsForAdminList(): Promise<AdminRegionListItem[]> {
    return db
        ?.select({
            id: region.id,
            address: region.address,
            city: region.city,
            state: region.state,
            type: region.type,
            description: region.description,
            finished: region.finished,
            buildings: region.buildings,
            area: region.area,
            creatorUUID: region.creatorUUID,
            builders: region.builders,
            createdAt: region.createdAt,
        })
        .from(region) ?? [];
}

export interface RegionSearchItem {
    id: string;
    city: string;
    state: string;
    address: string;
    description: string | null;
    type: string;
    finished: boolean;
}

/**
 * Public, minimal projection for the client-side search box. Deliberately
 * excludes creator/builder Minecraft UUIDs, polygons and other internal fields
 * so the public map never ships every player's UUID to anonymous visitors.
 */
export async function getRegionsForSearch(): Promise<RegionSearchItem[]> {
    return db
        ?.select({
            id: region.id,
            city: region.city,
            state: region.state,
            address: region.address,
            description: region.description,
            type: region.type,
            finished: region.finished,
        })
        .from(region) ?? [];
}

export async function getAllRegionsAsGeoJSON() {
    // Project only the columns the FeatureCollection needs — avoids shipping
    // landuse JSON, builder/creator UUIDs and other columns for every region on
    // every public map load.
    const regions = await db
        ?.select({
            id: region.id,
            type: region.type,
            finished: region.finished,
            polygon: region.polygon,
        })
        .from(region) ?? [];
    return {
        type: "FeatureCollection",
        features: regions.map((r) => ({
            type: "Feature",
            properties: {
                id: r.id,
                type: r.type,
                finished: r.finished,
            },
            geometry: {
                type: "Polygon",
                coordinates: [r.polygon.map(e => [e[1], e[0]]) as [number, number][]]
            }
        }))
    }
}

export async function getRegion(regionId: string) {
    return db?.select().from(region).where(eq(region.id, regionId)).limit(1).then(res => res[0]);
}

export async function getRegionCountByCreator(creatorUUID: string, filterFinished: boolean | null = null) {
    const query = db?.select({ count: count() }).from(region).where(and(eq(region.creatorUUID, creatorUUID), filterFinished !== null ? eq(region.finished, filterFinished) : undefined));

    return query.then(res => res[0].count);
}

export async function getRegionTotalSizeByCreator(creatorUUID: string, filterFinished: boolean | null = null) {
    const query = db?.select({ area: sum(region.area) }).from(region).where(and(eq(region.creatorUUID, creatorUUID), filterFinished !== null ? eq(region.finished, filterFinished) : undefined));

    return query.then(res => {
        const area = res[0].area;
        return area ? parseFloat(area.toString()) : 0;
    });
}

export async function getRegionsByCreator(creatorUUID: string) {
    return db?.select().from(region)
        .where(eq(region.creatorUUID, creatorUUID))
        .orderBy(desc(region.createdAt));
}

export async function getRegionsByCreatorAsGeoJSON(creatorUUID: string): Promise<RegionGeoJSON> {
    const regions = await getRegionsByCreator(creatorUUID);
    return regionsToCreatorGeoJSON(regions ?? []);
}

export async function getTotalBuildingsByCreator(creatorUUID: string) {
    return db?.select({ buildings: sum(region.buildings) })
        .from(region)
        .where(eq(region.creatorUUID, creatorUUID))
        .then(res => {
            const val = res[0]?.buildings;
            return val ? parseInt(val.toString()) : 0;
        });
}

export async function getRegionsWithoutLanduse() {
    return db?.select({
        id: region.id,
        city: region.city,
        state: region.state,
        polygon: region.polygon,
    }).from(region).where(isNull(region.landuse));
}

export async function getRegionLanduseStats() {
    const total = await db?.select({ count: count() }).from(region).then(r => r[0].count);
    const withData = await db?.select({ count: count() }).from(region)
        .where(isNotNull(region.landuse)).then(r => r[0].count);
    return { total, withData, missing: total - withData };
}
