import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getRegionsByBuilder } from "@/actions/builder/GetBuilderRegions";
import getUser from "@/actions/minecraft/user";
import { getGlobalStats } from "@/actions/stats/GetGlobalStats";
import BuilderProfileView from "@/components/builder/BuilderProfileView";
import { getMetricRank, summarizeBuilderRegions } from "@/lib/builderProfile";
import { normalizeMinecraftUuid } from "@/lib/minecraftUuid";
import { regionsToCreatorGeoJSON } from "@/lib/regionGeo";

export const dynamic = "force-dynamic";

const getBuilderUser = cache(getUser);

export async function generateMetadata({ params }: { params: Promise<{ uuid: string }> }): Promise<Metadata> {
    const { uuid: rawUuid } = await params;
    const uuid = normalizeMinecraftUuid(rawUuid);
    if (!uuid) return { title: "Builder nicht gefunden — BTE Germany" };

    const player = await getBuilderUser(uuid);
    const username = player?.username ?? uuid.slice(0, 8);
    return {
        title: `${username} — Builderprofil`,
        description: `Regionen, Punkte und Baustatistiken von ${username} auf BTE Germany.`,
    };
}

export default async function BuilderProfilePage({ params }: { params: Promise<{ uuid: string }> }) {
    const { uuid: rawUuid } = await params;
    const normalizedUuid = normalizeMinecraftUuid(rawUuid);
    if (!normalizedUuid) notFound();

    const uuid = normalizedUuid.toLowerCase();
    const [player, regions, globalStats] = await Promise.all([
        getBuilderUser(uuid),
        getRegionsByBuilder(uuid),
        getGlobalStats(),
    ]);
    if (regions.length === 0) notFound();

    return (
        <BuilderProfileView
            uuid={uuid}
            username={player?.username ?? `Builder ${uuid.slice(0, 8)}`}
            summary={summarizeBuilderRegions(uuid, regions)}
            score={globalStats.ranking.find((entry) => entry.uuid.toLowerCase() === uuid)}
            ranks={{
                points: getMetricRank(globalStats.ranking, uuid, (entry) => entry.totalPoints),
                area: getMetricRank(globalStats.ranking, uuid, (entry) => entry.totalArea),
                buildings: getMetricRank(globalStats.ranking, uuid, (entry) => entry.buildings),
            }}
            geoJSON={regionsToCreatorGeoJSON(regions)}
        />
    );
}
