"use client";

import dynamic from "next/dynamic";
import type { RegionGeoJSON } from "@/lib/regionGeo";

const ProfileMiniMap = dynamic(() => import("@/components/profile/ProfileMiniMap"), { ssr: false });

export default function ProfileMiniMapWrapper({ geoJSON }: { geoJSON: RegionGeoJSON }) {
    return <ProfileMiniMap geoJSON={geoJSON} />;
}
