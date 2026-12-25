import Image from "next/image";
import Link from "next/link";

import { BackLink, DetailList, MapLedger, PageShell } from "@/components/common/PageLayout";
import { PANEL, TEXT_LINK } from "@/components/common/panel";
import SectionHeading from "@/components/common/SectionHeading";
import ProfileMiniMapWrapper from "@/components/profile/ProfileMiniMapWrapper";
import LanduseBreakdown from "@/components/region/LanduseBreakdown";
import RegionList from "@/components/region/RegionList";
import { BuildProgress } from "@/components/region/RegionStatus";
import StateAreaBars from "@/components/region/StateAreaBars";
import type { BuilderSummary } from "@/lib/builderProfile";
import { formatArea, formatDate, formatNumber, formatRegionCount } from "@/lib/format";
import type { RegionGeoJSON } from "@/lib/regionGeo";
import type { PlayerScore } from "@/lib/scoring";

/**
 * Darstellung des Builderprofils, getrennt vom Laden der Daten. Die Zahlen
 * unterscheiden bewusst zwischen den ganzen Projekten und dem persönlich
 * gewerteten Anteil: in Teams wird die Fläche unter den Buildern geteilt.
 */
export default function BuilderProfileView({
    uuid,
    username,
    summary,
    score,
    ranks,
    geoJSON,
}: {
    uuid: string;
    username: string;
    summary: BuilderSummary;
    /** Eintrag in der Gesamtwertung, falls vorhanden. */
    score?: PlayerScore;
    ranks: { points: number | null; area: number | null; buildings: number | null };
    geoJSON: RegionGeoJSON;
}) {
    const regionCount = summary.list.length;
    const hasLanduse = Object.values(summary.landuse).some((value) => value > 0);

    return (
        <PageShell>
            <section aria-labelledby="builder" className="space-y-8">
                <header>
                    <BackLink href="/stats">Statistiken</BackLink>
                    <div className="mt-4 flex items-start gap-4 sm:items-center sm:gap-6">
                        <Image
                            src={`https://minotar.net/helm/${uuid}`}
                            alt=""
                            width={96}
                            height={96}
                            priority
                            className="size-16 shrink-0 rounded-xl bg-neutral-800 [image-rendering:pixelated] sm:size-24"
                        />
                        <div className="min-w-0">
                            <h1 id="builder" className="break-words text-3xl font-bold tracking-tight text-white sm:text-4xl md:text-5xl">
                                {username}
                            </h1>
                            <p className="mt-2 max-w-2xl text-base text-neutral-400 text-pretty">
                                {ranks.points !== null && (
                                    <>
                                        <span className="text-neutral-200">Platz {formatNumber(ranks.points)}</span> der
                                        Gesamtwertung.{" "}
                                    </>
                                )}
                                {summary.firstActivity && <>Baut seit dem {formatDate(summary.firstActivity)}</>}
                                {summary.firstActivity && summary.states.length > 0 && (
                                    <>
                                        {" "}in {summary.states.length}{" "}
                                        {summary.states.length === 1 ? "Bundesland" : "Bundesländern"}
                                    </>
                                )}
                                {summary.firstActivity && "."}
                            </p>
                        </div>
                    </div>
                </header>

                <MapLedger
                    map={<ProfileMiniMapWrapper geoJSON={geoJSON} />}
                    top={<BuildProgress finished={summary.finishedRegions} total={regionCount} types={summary.types} />}
                    rows={[
                        {
                            label: "Punkte",
                            detail: ranks.points !== null ? `Platz ${formatNumber(ranks.points)}` : "noch ohne Platzierung",
                            value: formatNumber(summary.totalPoints),
                        },
                        {
                            label: "Fläche der Projekte",
                            detail:
                                ranks.area !== null && score
                                    ? `${formatArea(score.totalArea)} gewertet, Platz ${formatNumber(ranks.area)}`
                                    : undefined,
                            value: formatArea(summary.projectArea),
                        },
                        {
                            label: "Gebäude",
                            detail:
                                ranks.buildings !== null && score
                                    ? `${formatNumber(score.buildings)} gewertet, Platz ${formatNumber(ranks.buildings)}`
                                    : undefined,
                            value: formatNumber(summary.projectBuildings),
                        },
                        {
                            label: "Regionen",
                            detail: `${formatNumber(summary.createdRegions)} erstellt, ${formatNumber(summary.contributedRegions)} mitgebaut`,
                            value: formatNumber(regionCount),
                        },
                    ]}
                />
            </section>

            <div className="grid grid-cols-1 gap-x-10 gap-y-14 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
                <div className="space-y-14">
                    <section aria-labelledby="bundeslaender" className="space-y-5">
                        <SectionHeading
                            id="bundeslaender"
                            title="Wo gebaut wurde"
                            description="Fläche der Projekte je Bundesland."
                        />
                        <div className={`${PANEL} p-5 sm:p-6`}>
                            <StateAreaBars states={summary.states} />
                        </div>
                    </section>

                    <section aria-labelledby="details" className="space-y-5">
                        <SectionHeading id="details" title="Details" />
                        <div className={`${PANEL} p-5 sm:p-6`}>
                            <DetailList
                                rows={[
                                    {
                                        label: "Größtes Projekt",
                                        value: summary.largestRegion ? (
                                            <Link href={`/region/${summary.largestRegion.id}`} prefetch={false} className={TEXT_LINK}>
                                                {summary.largestRegion.address || summary.largestRegion.city || "Region ansehen"}
                                            </Link>
                                        ) : (
                                            "–"
                                        ),
                                    },
                                    { label: "Ø Projektfläche", value: formatArea(summary.projectArea / Math.max(1, regionCount)) },
                                    { label: "Teamprojekte", value: `${formatNumber(summary.teamRegions)} von ${formatRegionCount(regionCount)}` },
                                    { label: "Zuletzt aktiv", value: formatDate(summary.latestActivity) },
                                    {
                                        label: "Minecraft-UUID",
                                        value: <span className="break-all font-mono text-xs font-normal text-neutral-300">{uuid}</span>,
                                    },
                                ]}
                            />
                        </div>
                    </section>
                </div>

                {hasLanduse && (
                    <section aria-labelledby="flaechennutzung" className="space-y-5">
                        <SectionHeading
                            id="flaechennutzung"
                            title="Flächennutzung"
                            description="Was laut OpenStreetMap in den Projekten liegt."
                        />
                        <div className={`${PANEL} p-5 sm:p-6`}>
                            <LanduseBreakdown
                                landuse={summary.landuse}
                                coverage={summary.landuseCoverage}
                                caption={`Flächennutzung der Projekte von ${username}`}
                            />
                        </div>
                    </section>
                )}
            </div>

            <section aria-labelledby="regionen" className="space-y-5">
                <SectionHeading
                    id="regionen"
                    title="Alle Regionen"
                    description="Selbst erstellt oder mitgebaut. Die Punkte zeigen den persönlichen Anteil an der Region."
                />
                <RegionList regions={summary.list} />
            </section>
        </PageShell>
    );
}
