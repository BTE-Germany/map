import { getRegionsByCreator } from "@/actions/region/GetRegions";
import ProfileOverview from "@/components/profile/ProfileOverview";
import { getSession } from "@/lib/auth";
import { buildProfileOverview } from "@/lib/profileOverview";

export default async function ProfilePage() {
    const session = await getSession();
    const uuid = session?.user.minecraft_uuid || "";
    const regions = (await getRegionsByCreator(uuid)) ?? [];

    return <ProfileOverview uuid={uuid} data={buildProfileOverview(regions)} />;
}
