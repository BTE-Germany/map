"use client";

import { Layer, Map as MaplibreMap, Source } from "@vis.gl/react-maplibre";
import "maplibre-gl/dist/maplibre-gl.css";
import maplibregl from "maplibre-gl";
import { DEFAULT_MAP_STYLE_URL } from "@/lib/mapStyles";
import { boundsOf } from "@/lib/regionGeo";
import { regionColorKey } from "@/lib/regionMeta";
import useUserSettings from "@/stores/UserSettingsStore";

const MAP_STYLE = DEFAULT_MAP_STYLE_URL;

interface Props {
    /** Polygon stored as [lat, lon][] */
    polygon: [number, number][];
    finished: boolean;
    type?: string;
}

export default function RegionMiniMap({ polygon, finished, type }: Props) {
    const color = useUserSettings((state) => state.regionColors[regionColorKey({ type, finished })]);
    // Convert [lat, lon] → [lon, lat] for GeoJSON
    const coordinates = polygon.map(([lat, lon]) => [lon, lat] as [number, number]);

    const geoJSON = {
        type: "FeatureCollection" as const,
        features: [
            {
                type: "Feature",
                properties: { finished },
                geometry: { type: "Polygon", coordinates: [coordinates] },
            },
        ],
    };

    const bounds = boundsOf(coordinates);

    return (
        <MaplibreMap
            // Ausschnitt von Anfang an statt erst nach dem Laden aller Kacheln.
            initialViewState={
                bounds
                    ? { bounds, fitBoundsOptions: { padding: 48, maxZoom: 16 } }
                    : { longitude: 10.45, latitude: 51.16, zoom: 5 }
            }
            mapLib={maplibregl as any}
            mapStyle={MAP_STYLE}
            attributionControl={false}
            style={{ width: "100%", height: "100%" }}
            interactive={false}
        >
            <Source id="region" type="geojson" data={geoJSON as any}>
                <Layer
                    id="region-fill"
                    type="fill"
                    paint={{ "fill-color": color, "fill-opacity": 0.35 }}
                />
                <Layer
                    id="region-line"
                    type="line"
                    paint={{ "line-color": color, "line-width": 2 }}
                />
            </Source>
        </MaplibreMap>
    );
}
