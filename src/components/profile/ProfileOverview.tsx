import Link from "next/link";

import { MapLedger } from "@/components/common/PageLayout";
import { PANEL, TEXT_LINK } from "@/components/common/panel";
import SectionHeading from "@/components/common/SectionHeading";
import ProfileMiniMapWrapper from "@/components/profile/ProfileMiniMapWrapper";
import RegionList, { type RegionListItem } from "@/components/region/RegionList";
import { BuildProgress } from "@/components/region/RegionStatus";
import StateAreaBars from "@/components/region/StateAreaBars";
import { Button } from "@/components/ui/button";
import { formatArea, formatNumber } from "@/lib/format";
import type { RegionGeoJSON } from "@/lib/regionGeo";

export interface ProfileOverviewData {
    totalRegions: number;
    finishedRegions: number;
    finishedArea: number;
    totalArea: number;
    totalBuildings: number;
    types: Array<{ type: string; count: number }>;
    states: Array<{ state: string; count: number; area: number }>;
    recent: RegionListItem[];
    geoJSON: RegionGeoJSON;
}

export default function ProfileOverview({ uuid, data }: { uuid: string; data: ProfileOverviewData }) {
    if (data.totalRegions === 0) {
        return (
            <div className={`${PANEL} flex flex-col items-center px-6 py-20 text-center`}>
                <h2 className="text-xl font-semibold tracking-tight text-white">Deine Karte ist noch leer</h2>
                <p className="mt-2 max-w-md text-base text-neutral-400 text-pretty">
                    Sobald du auf dem Server deine erste Region angelegt hast, erscheint sie hier mit Fläche, Gebäuden
                    und Baufortschritt.
                </p>
                <Button asChild className="mt-6">
                    <Link href="/">Karte öffnen</Link>
                </Button>
            </div>
        );
    }

    return (
        <div className="space-y-14">
            <MapLedger
                map={<ProfileMiniMapWrapper geoJSON={data.geoJSON} />}
                top={<BuildProgress finished={data.finishedRegions} total={data.totalRegions} types={data.types} />}
                rows={[
                    { label: "Regionen", detail: "von dir erstellt", value: formatNumber(data.totalRegions) },
                    {
                        label: "Fläche",
                        detail: `davon ${formatArea(data.finishedArea)} fertig`,
                        value: formatArea(data.totalArea),
                    },
                    { label: "Gebäude", detail: "in all deinen Regionen", value: formatNumber(data.totalBuildings) },
                ]}
            />

            <div className="grid grid-cols-1 gap-x-10 gap-y-14 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
                <section aria-labelledby="zuletzt" className="space-y-5">
                    <SectionHeading
                        id="zuletzt"
                        title="Zuletzt bearbeitet"
                        actions={
                            <Link href="/profile/regions" className={`text-sm text-neutral-200 ${TEXT_LINK}`}>
                                Alle Regionen
                            </Link>
                        }
                    />
                    <RegionList regions={data.recent} />
                </section>

                <section aria-labelledby="bundeslaender" className="space-y-5">
                    <SectionHeading id="bundeslaender" title="Deine Bundesländer" />
                    <div className={`${PANEL} p-5 sm:p-6`}>
                        <StateAreaBars states={data.states} limit={6} />
                    </div>
                </section>
            </div>

            <p className="text-sm text-neutral-400">
                So sehen dich andere:{" "}
                <Link href={`/builder/${uuid}`} prefetch={false} className={`text-neutral-200 ${TEXT_LINK}`}>
                    dein öffentliches Builderprofil
                </Link>
                . Es zählt auch Regionen mit, an denen du nur mitgebaut hast.
            </p>
        </div>
    );
}
