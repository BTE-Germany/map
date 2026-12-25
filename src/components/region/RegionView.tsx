import Link from "next/link";
import { MapIcon } from "lucide-react";

import { BackLink, DetailList, MapLedger, PageShell } from "@/components/common/PageLayout";
import { PANEL, TEXT_LINK } from "@/components/common/panel";
import SanitizedHtml from "@/components/common/SanitizedHtml";
import SectionHeading from "@/components/common/SectionHeading";
import Region3DMapGated from "@/components/map/region/Region3DMapGated";
import RegionImageGallery from "@/components/map/region/RegionImageGallery";
import RegionMiniMapWrapper from "@/components/map/region/RegionMiniMapWrapper";
import BuilderTeam, { type TeamMember } from "@/components/region/BuilderTeam";
import LanduseBreakdown from "@/components/region/LanduseBreakdown";
import { RegionStatus } from "@/components/region/RegionStatus";
import { Button } from "@/components/ui/button";
import type { LandUseStats } from "@/db/schema";
import { stateCodeToName } from "@/lib/federalStates";
import { formatArea, formatDate, formatNumber } from "@/lib/format";
import { cityHref, REGION_TYPE_LABELS, type RegionType } from "@/lib/regionMeta";

export interface RegionViewData {
    id: string;
    address: string;
    city: string;
    state: string;
    type: RegionType;
    finished: boolean;
    description: string | null;
    area: number;
    buildings: number;
    polygon: [number, number][];
    landuse: LandUseStats | null;
    createdAt: Date | null;
    modifiedAt: Date | null;
}

/** Darstellung einer Region; Laden und Berechtigungen liegen in der Route. */
export default function RegionView({
    region,
    score,
    owner,
    builders,
    canUpload,
    editAction,
}: {
    region: RegionViewData;
    score: { total: number; perBuilder: number; teamSize: number };
    /** Nur für Standardregionen: Plots und Events haben kein Bauteam. */
    owner: TeamMember | null;
    builders: TeamMember[];
    canUpload: boolean;
    editAction?: React.ReactNode;
}) {
    const stateName = region.state ? stateCodeToName(region.state) : "";
    const city = cityHref(region.state, region.city);
    const modified =
        region.modifiedAt &&
        region.createdAt &&
        Math.abs(region.modifiedAt.getTime() - region.createdAt.getTime()) > 60_000
            ? region.modifiedAt
            : null;

    return (
        <PageShell>
            <section aria-labelledby="region" className="space-y-8">
                <header>
                    <BackLink href={`/?region=${region.id}`}>Karte</BackLink>
                    <div className="mt-4 flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
                        <div className="min-w-0 max-w-3xl">
                            <h1 id="region" className="break-words text-3xl font-bold tracking-tight text-white text-balance sm:text-4xl md:text-5xl">
                                {region.address || region.city || "Region"}
                            </h1>
                            {(region.city || stateName) && (
                                <p className="mt-3 text-base text-neutral-400">
                                    {city ? (
                                        <Link href={city} prefetch={false} className={`text-neutral-200 ${TEXT_LINK}`}>
                                            {region.city}
                                        </Link>
                                    ) : (
                                        region.city
                                    )}
                                    {stateName !== region.city && [region.city && ", ", stateName]}
                                </p>
                            )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            {editAction}
                            <Button asChild size="sm">
                                <Link href={`/?region=${region.id}`}>
                                    <MapIcon aria-hidden />
                                    Auf der Karte öffnen
                                </Link>
                            </Button>
                        </div>
                    </div>
                </header>

                <MapLedger
                    map={<RegionMiniMapWrapper polygon={region.polygon} finished={region.finished} type={region.type} />}
                    top={
                        <>
                            <RegionStatus finished={region.finished} type={region.type} className="text-base font-medium text-white" />
                            <p className="mt-1 text-sm text-neutral-400 text-pretty">
                                {region.finished ? "Diese Region ist vollständig gebaut." : "An dieser Region wird noch gebaut."}
                            </p>
                        </>
                    }
                    rows={[
                        { label: "Fläche", value: formatArea(region.area) },
                        { label: "Gebäude", value: formatNumber(region.buildings) },
                        {
                            label: "Punkte",
                            detail: score.teamSize > 1 ? `${formatNumber(score.perBuilder)} je Builder` : undefined,
                            value: formatNumber(score.total),
                        },
                    ]}
                />
            </section>

            <div className="grid grid-cols-1 gap-x-10 gap-y-14 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
                <div className="min-w-0 space-y-14">
                    {region.description && (
                        <section aria-labelledby="beschreibung" className="space-y-4">
                            <SectionHeading id="beschreibung" title="Beschreibung" />
                            {/* Kann übernommenes HTML enthalten, daher bereinigt gerendert. */}
                            <SanitizedHtml html={region.description} className="max-w-[70ch] text-base leading-relaxed text-neutral-300" />
                        </section>
                    )}
                    <RegionImageGallery regionId={region.id} canUpload={canUpload} variant="page" />
                    <Region3DMapGated polygon={region.polygon} variant="page" />
                </div>

                <div className="min-w-0 space-y-14">
                    {owner && (
                        <section aria-labelledby="team" className="space-y-4">
                            <SectionHeading id="team" title="Gebaut von" />
                            <div className={`${PANEL} px-5 py-3 sm:px-6 sm:py-4`}>
                                <BuilderTeam owner={owner} builders={builders} />
                            </div>
                        </section>
                    )}

                    {region.landuse && (
                        <section aria-labelledby="flaechennutzung" className="space-y-4">
                            <SectionHeading id="flaechennutzung" title="Flächennutzung" />
                            <div className={`${PANEL} p-5 sm:p-6`}>
                                <LanduseBreakdown landuse={region.landuse} totalArea={region.area} caption="Flächennutzung dieser Region" />
                            </div>
                        </section>
                    )}

                    <section aria-labelledby="details" className="space-y-4">
                        <SectionHeading id="details" title="Details" />
                        <div className={`${PANEL} p-5 sm:p-6`}>
                            <DetailList
                                rows={[
                                    { label: "Typ", value: REGION_TYPE_LABELS[region.type] ?? region.type },
                                    { label: "Erstellt", value: formatDate(region.createdAt) },
                                    ...(modified ? [{ label: "Zuletzt geändert", value: formatDate(modified) }] : []),
                                ]}
                            />
                        </div>
                    </section>
                </div>
            </div>
        </PageShell>
    );
}
