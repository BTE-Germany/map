import { getGlobalStats } from "@/actions/stats/GetGlobalStats";
import StatsView from "@/components/stats/StatsView";

export const dynamic = "force-dynamic";

export default async function StatsPage() {
    const stats = await getGlobalStats();
    return <StatsView stats={stats} />;
}
