import { getRegionsByCreator } from "@/actions/region/GetRegions";
import SectionHeading from "@/components/common/SectionHeading";
import RegionList from "@/components/region/RegionList";
import { getSession } from "@/lib/auth";
import { toListItem } from "@/lib/profileOverview";

export default async function ProfileRegionsPage() {
    const session = await getSession();
    const regions = (await getRegionsByCreator(session?.user.minecraft_uuid ?? "")) ?? [];

    return (
        <section aria-labelledby="meine-regionen" className="space-y-5">
            <SectionHeading
                id="meine-regionen"
                title="Meine Regionen"
                description="Alle Regionen, die du auf der Karte erstellt hast."
            />
            <RegionList dateLabel="Erstellt" regions={regions.map((region) => toListItem(region, region.createdAt))} />
        </section>
    );
}
