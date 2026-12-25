"use client";

import { Layer, Map as MaplibreMap, Source } from "@vis.gl/react-maplibre";
import "maplibre-gl/dist/maplibre-gl.css";
import maplibregl from "maplibre-gl";
import { useMemo } from "react";
import type { ExpressionSpecification } from "maplibre-gl";
import { DEFAULT_MAP_STYLE_URL } from "@/lib/mapStyles";
import { boundsOf, regionGeoJSONToPoints, type RegionGeoJSON } from "@/lib/regionGeo";
import useUserSettings from "@/stores/UserSettingsStore";

const MAP_STYLE = DEFAULT_MAP_STYLE_URL;

export default function ProfileMiniMap({ geoJSON }: { geoJSON: RegionGeoJSON }) {
    const markers = useMemo(() => regionGeoJSONToPoints(geoJSON), [geoJSON]);
    const regionColors = useUserSettings((state) => state.regionColors);
    // Dieselbe Farbregel wie auf der großen Karte, inklusive eigener Farben.
    const color = [
        "case",
        ["==", ["get", "type"], "event"], regionColors.event,
        ["==", ["get", "type"], "plot"], regionColors.plot,
        ["==", ["get", "finished"], true], regionColors.finished,
        regionColors.inProgress,
    ] as unknown as ExpressionSpecification;

    const bounds = boundsOf(geoJSON.features.flatMap((f) => f.geometry.coordinates[0] as [number, number][]));

    return (
        <MaplibreMap
            // Ausschnitt von Anfang an statt erst nach dem Laden aller Kacheln.
            initialViewState={
                bounds
                    ? { bounds, fitBoundsOptions: { padding: 48, maxZoom: 13 } }
                    : { longitude: 10.45, latitude: 51.16, zoom: 5 }
            }
            mapLib={maplibregl}
            mapStyle={MAP_STYLE}
            attributionControl={false}
            style={{ width: "100%", height: "100%" }}
            interactive={false}
        >
            <Source id="user-regions" type="geojson" data={geoJSON}>
                <Layer
                    id="user-region-fill"
                    type="fill"
                    paint={{
                        "fill-color": color,
                        "fill-opacity": 0.35,
                    }}
                />
                <Layer
                    id="user-region-line"
                    type="line"
                    paint={{
                        "line-color": color,
                        "line-width": 1.5,
                    }}
                />
            </Source>

            <Source id="user-region-markers" type="geojson" data={markers}>
                <Layer
                    id="user-region-marker-halo"
                    type="circle"
                    paint={{
                        "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 7, 9, 11, 13, 15],
                        "circle-color": color,
                        "circle-opacity": 0.2,
                    }}
                />
                <Layer
                    id="user-region-marker"
                    type="circle"
                    paint={{
                        "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 3.5, 9, 5, 13, 6.5],
                        "circle-color": color,
                        "circle-stroke-width": 1.5,
                        "circle-stroke-color": "rgba(255,255,255,0.85)",
                    }}
                />
            </Source>
        </MaplibreMap>
    );
}
