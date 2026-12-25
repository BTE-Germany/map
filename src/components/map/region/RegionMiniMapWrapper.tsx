"use client";

import dynamic from "next/dynamic";

const RegionMiniMap = dynamic(() => import("@/components/map/region/RegionMiniMap"), { ssr: false });

export default function RegionMiniMapWrapper({
    polygon,
    finished,
    type,
}: {
    polygon: [number, number][];
    finished: boolean;
    type?: string;
}) {
    return <RegionMiniMap polygon={polygon} finished={finished} type={type} />;
}
