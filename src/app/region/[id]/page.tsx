import { notFound } from "next/navigation";

import getUser, { type Player } from "@/actions/minecraft/user";
import { getRegion } from "@/actions/region/GetRegions";
import RegionAdminEditButton from "@/components/admin/regions/RegionAdminEditButton";
import { htmlToPlainText } from "@/components/common/SanitizedHtml";
import RegionEditDialog from "@/components/map/region/RegionEditDialog";
import type { TeamMember } from "@/components/region/BuilderTeam";
import RegionView from "@/components/region/RegionView";
import type { LandUseStats } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { scoreRegion } from "@/lib/scoring";

function toTeamMember(player: Player): TeamMember {
    return { uuid: player.raw_id, username: player.username, avatar: player.avatar };
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const region = await getRegion(id);
    if (!region) return { title: "Region nicht gefunden — BTE Germany" };
    // Descriptions may contain HTML; use plain text for the meta tag.
    const plainDescription = htmlToPlainText(region.description);
    return {
        title: `${region.address} — BTE Germany`,
        description: plainDescription || `Region in ${region.city}`,
    };
}

export default async function RegionPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    // region + session don't depend on each other — fetch concurrently.
    const [region, session] = await Promise.all([getRegion(id), getSession()]);
    if (!region) notFound();

    // Creator + all builder profiles resolve concurrently (and getUser is cached).
    const [owner, builderProfiles] = await Promise.all([
        getUser(region.creatorUUID),
        Promise.all((region.builders ?? []).map((uuid) => getUser(uuid))),
    ]);

    const isCreator = session?.user?.minecraft_uuid === region.creatorUUID;
    const roles = session?.user?.realm_access?.roles ?? [];
    const isAdmin = hasPermission(roles, PERMISSIONS.REGIONS_EDIT);
    const score = scoreRegion(region);

    // Admins get the full edit dialog (it covers everything the creator one does).
    const editAction = isAdmin ? (
        <RegionAdminEditButton
            region={{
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
            }}
        />
    ) : isCreator ? (
        <RegionEditDialog
            regionId={id}
            initialDescription={region.description ?? ""}
            initialFinished={region.finished}
            initialBuilders={region.builders ?? []}
        />
    ) : null;

    return (
        <RegionView
            region={{
                id: region.id,
                address: region.address,
                city: region.city,
                state: region.state,
                type: region.type,
                finished: region.finished,
                description: region.description,
                area: parseFloat(region.area ?? "0") || 0,
                buildings: region.buildings ?? 0,
                polygon: region.polygon as [number, number][],
                landuse: (region.landuse as LandUseStats | null | undefined) ?? null,
                createdAt: region.createdAt ? new Date(region.createdAt) : null,
                modifiedAt: region.modifiedAt ? new Date(region.modifiedAt) : null,
            }}
            score={{ total: score.total, perBuilder: score.perBuilder, teamSize: score.team.length }}
            // Bauteam entfällt bei Plots und Events.
            owner={owner && region.type === "default" ? toTeamMember(owner) : null}
            builders={builderProfiles.filter((player) => player !== null).map(toTeamMember)}
            canUpload={isCreator || isAdmin}
            editAction={editAction}
        />
    );
}
