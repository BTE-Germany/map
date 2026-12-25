import Link from "next/link";

import { BackLink, DetailList, MapLedger, PageShell } from "@/components/common/PageLayout";
import { PANEL, TEXT_LINK } from "@/components/common/panel";
import SectionHeading from "@/components/common/SectionHeading";
import ProfileMiniMapWrapper from "@/components/profile/ProfileMiniMapWrapper";
import LanduseBreakdown from "@/components/region/LanduseBreakdown";
import RegionList from "@/components/region/RegionList";
import { BuildProgress } from "@/components/region/RegionStatus";
import TopPlayerRow from "@/components/stats/TopPlayerRow";
import type { CityStats } from "@/lib/cityStats";
import { formatArea, formatDate, formatNumber, formatShare } from "@/lib/format";
import type { RegionGeoJSON } from "@/lib/regionGeo";

/**
 * Die Darstellung einer Stadtstatistik, getrennt von ihrer Beschaffung: die
 * Route lädt, diese Komponente zeigt. Das hält die Seite auf Datenzugriff
 * reduziert und macht die Ansicht ohne Datenbank darstellbar.
 */
export default function CityStatsView({ stats, geoJSON }: { stats: CityStats; geoJSON: RegionGeoJSON }) {
    const maxPoints = stats.topPlayers[0]?.totalPoints ?? 0;
    const hasLanduse = Object.values(stats.landuse).some((value) => value > 0);

    return (
        <PageShell>
            <section aria-labelledby="stadt" className="space-y-8">
                <header>
                    <BackLink href="/stats">Statistiken</BackLink>
                    <h1 id="stadt" className="mt-4 break-words text-4xl font-bold tracking-tight text-white text-balance md:text-5xl">
                        {stats.city}
                    </h1>
                    {/* Anteil an der Fläche, die das Projekt in diesem Land beansprucht —
                        nicht an der amtlichen Landesfläche. Die Formulierung muss das
                        tragen, sonst liest sich ein Drittel Nordrhein-Westfalens daraus. */}
                    <p className="mt-3 max-w-2xl text-base text-neutral-400 text-pretty">
                        {stats.rankInState > 0 ? (
                            <>
                                <span className="text-neutral-200">
                                    Platz {stats.rankInState} von {stats.citiesInState}
                                </span>{" "}
                                der Städte in {stats.stateName}, mit {formatShare(stats.shareOfStateArea)} aller dortigen
                                Regionsflächen.
                            </>
                        ) : (
                            <>Stadt in {stats.stateName}.</>
                        )}
                        {stats.firstActivity && <> Gebaut wird hier seit dem {formatDate(stats.firstActivity)}.</>}
                    </p>
                </header>

                <MapLedger
                    map={<ProfileMiniMapWrapper geoJSON={geoJSON} />}
                    top={<BuildProgress finished={stats.finishedRegions} total={stats.regions} types={stats.types} />}
                    rows={[
                        {
                            label: "Fläche",
                            detail: `davon ${formatArea(stats.finishedArea)} fertig`,
                            value: formatArea(stats.totalArea),
                        },
                        {
                            label: "Gebäude",
                            detail: `${formatNumber(stats.finishedBuildings)} in fertigen Regionen`,
                            value: formatNumber(stats.buildings),
                        },
                        { label: "Builder", detail: "an dieser Stadt beteiligt", value: formatNumber(stats.builders) },
                        { label: "Punkte", detail: "aller Regionen zusammen", value: formatNumber(stats.totalPoints) },
                    ]}
                />
            </section>

            <div className="grid grid-cols-1 gap-x-10 gap-y-14 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
                <section aria-labelledby="top-builder" className="space-y-5">
                    <SectionHeading
                        id="top-builder"
                        title="Top Builder"
                        description={`Wer in ${stats.city} die meisten Punkte gesammelt hat.`}
                    />
                    <div className={`${PANEL} p-2`}>
                        {stats.topPlayers.length === 0 ? (
                            <p className="px-3 py-10 text-center text-sm text-neutral-400">
                                Für diese Stadt sind noch keine Punkte vergeben.
                            </p>
                        ) : (
                            stats.topPlayers.map((player, i) => (
                                <TopPlayerRow key={player.uuid} player={player} rank={i + 1} maxPoints={maxPoints} />
                            ))
                        )}
                    </div>
                </section>

                <div className="space-y-14">
                    {hasLanduse && (
                        <section aria-labelledby="flaechennutzung" className="space-y-5">
                            <SectionHeading
                                id="flaechennutzung"
                                title="Flächennutzung"
                                description="Was laut OpenStreetMap in den Regionen liegt."
                            />
                            <div className={`${PANEL} p-5 sm:p-6`}>
                                {/* Ohne die Abdeckung wäre die Verteilung nicht einzuordnen: sie
                                    beschreibt nur die Regionen, für die OSM-Daten vorliegen. */}
                                <LanduseBreakdown
                                    landuse={stats.landuse}
                                    coverage={stats.landuseCoverage}
                                    caption={`Flächennutzung in ${stats.city}`}
                                />
                            </div>
                        </section>
                    )}

                    <section aria-labelledby="details" className="space-y-5">
                        <SectionHeading id="details" title="Details" />
                        <div className={`${PANEL} p-5 sm:p-6`}>
                            <DetailList
                                rows={[
                                    {
                                        label: "Größte Region",
                                        value: stats.largestRegion ? (
                                            <Link href={`/region/${stats.largestRegion.id}`} prefetch={false} className={TEXT_LINK}>
                                                {stats.largestRegion.address || formatArea(stats.largestRegion.area)}
                                            </Link>
                                        ) : (
                                            "–"
                                        ),
                                    },
                                    { label: "Ø Regionsfläche", value: formatArea(stats.totalArea / Math.max(1, stats.regions)) },
                                    { label: "Fläche im Bau", value: formatArea(stats.inProgressArea) },
                                    { label: "Zuletzt bearbeitet", value: formatDate(stats.latestActivity) },
                                ]}
                            />
                        </div>
                    </section>
                </div>
            </div>

            <section aria-labelledby="regionen" className="space-y-5">
                <SectionHeading
                    id="regionen"
                    title={`Alle Regionen in ${stats.city}`}
                    description={
                        stats.inProgressRegions > 0
                            ? `An ${formatNumber(stats.inProgressRegions)} von ${formatNumber(stats.regions)} wird noch gebaut.`
                            : "Hier ist alles fertig gebaut."
                    }
                />
                <RegionList
                    initialSort="area"
                    regions={stats.regionsList.map((entry) => ({
                        id: entry.id,
                        address: entry.address,
                        area: entry.area,
                        buildings: entry.buildings,
                        points: entry.points,
                        finished: entry.finished,
                        type: entry.type,
                        date: entry.modifiedAt ?? entry.createdAt,
                    }))}
                />
            </section>
        </PageShell>
    );
}
