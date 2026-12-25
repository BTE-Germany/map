import { useMap } from "@vis.gl/react-maplibre";
import { EyeIcon, EyeOffIcon, InfoIcon, LockIcon, MapIcon, MinusIcon, PersonStanding, PlusIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";

import defaultImage from "@/components/map/assets/default.png"
import hybridImage from "@/components/map/assets/hybrid.png"
import satelliteImage from "@/components/map/assets/satellite.png"

import Image from "next/image";
import { cn } from "@/lib/utils";
import useMapStyleStore from "@/stores/MapStyleStore";
import useMapOverlayStore from "@/stores/MapOverlayStore";
import {
    getMapAttributionsById,
    getMapStyleFamily,
    getMapStyleVariants,
    PRIMARY_MAP_STYLES,
    type PrimaryMapStyleId,
} from "@/lib/mapStyles";
import { useEffectiveGoogleRendering } from "@/hooks/use-google-basemap-rendering";
import type { StaticImageData } from "next/image";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";
import { useSession } from "next-auth/react";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import useStreetLevelStore from "@/stores/StreetLevelStore";

const stylePreviewImages: Record<PrimaryMapStyleId, StaticImageData> = {
    default: defaultImage,
    hybrid: hybridImage,
    satellite: satelliteImage
};

/** Ein Knopf in den Steuerleisten am Kartenrand. */
const CONTROL_BUTTON =
    "block cursor-pointer p-2 transition-colors hover:bg-white/[0.1] active:bg-white/[0.16] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-400";

const CONTROL_STACK =
    "pointer-events-auto flex flex-col divide-y divide-white/[0.08] overflow-hidden rounded-xl border border-white/[0.09] bg-[#161616]/95 text-neutral-100 shadow-lg shadow-black/30";

/** Google-backed styles send request data to a third party and need Plus. */
const isPlusStyle = (styleId: PrimaryMapStyleId) => styleId === "hybrid" || styleId === "satellite";

export default function MapControls() {
    const { mainMap: map } = useMap();
    const styleId = useMapStyleStore((state) => state.styleId);
    const setStyleId = useMapStyleStore((state) => state.setStyleId);
    const hidePlayers = useMapOverlayStore((state) => state.hidePlayers);
    const togglePlayers = useMapOverlayStore((state) => state.togglePlayers);
    const styleAttributions = getMapAttributionsById(styleId);
    // Only a *raster* Google basemap can't rotate; a vector one follows the
    // bearing. (Google draws its own credits either way, which is why those
    // styles carry no attributions and the line below hides itself.)
    const rotationBlocked = useEffectiveGoogleRendering(styleId) === "raster";
    // A variant (e.g. monochrome) keeps its parent's tile selected in the grid
    // and is picked from the smaller control underneath it.
    const activeFamily = getMapStyleFamily(styleId);
    const familyVariants = getMapStyleVariants(activeFamily);
    const isSelectingStreetLevel = useStreetLevelStore((state) => state.isSelecting);
    const startSelectingStreetLevel = useStreetLevelStore((state) => state.startSelecting);
    const cancelSelectingStreetLevel = useStreetLevelStore((state) => state.cancelSelecting);

    const [mapHeading, setMapHeading] = useState<number>(0);
    const [isDragging, setIsDragging] = useState<boolean>(false);
    const [dragStartX, setDragStartX] = useState<number>(0);
    const [dragStartBearing, setDragStartBearing] = useState<number>(0);

    const session = useSession()

    const roles = session.data?.user?.realm_access?.roles ?? [];
    const canChangeStyle = hasPermission(roles, PERMISSIONS.MAP_STYLES);
    const canUseStreetLevel = hasPermission(roles, PERMISSIONS.MAP_STREET_LEVEL_VIEW);

    useEffect(() => {
        if (!map) return;

        const updateHeading = () => {
            setMapHeading(map.getBearing());
        };

        map.on('rotate', updateHeading);
        map.on('load', updateHeading);

        return () => {
            map.off('rotate', updateHeading);
            map.off('load', updateHeading);
        };
    }, [map]);

    const handleMouseDown = (e: React.MouseEvent) => {
        if (!map) return;
        // Google's raster imagery has no heading — rotating maplibre alone would
        // slide the regions off the basemap underneath them.
        if (rotationBlocked) return;

        setIsDragging(true);
        setDragStartX(e.clientX);
        setDragStartBearing(map.getBearing());

        // Prevent the click event from firing immediately
        e.preventDefault();
    };

    const handleMouseMove = (e: MouseEvent) => {
        if (!isDragging || !map) return;

        const deltaX = e.clientX - dragStartX;
        const sensitivity = 0.5; // Adjust rotation sensitivity
        const newBearing = dragStartBearing + (deltaX * sensitivity);

        map.setBearing(newBearing);
    };

    const handleMouseUp = (e: MouseEvent) => {
        if (!isDragging) return;

        setIsDragging(false);

        // If the mouse hasn't moved much, treat it as a click to reset bearing
        const deltaX = Math.abs(e.clientX - dragStartX);
        if (deltaX < 5 && map) {
            map.setBearing(0);
        }
    };

    useEffect(() => {
        if (isDragging) {
            document.addEventListener('mousemove', handleMouseMove);
            document.addEventListener('mouseup', handleMouseUp);

            return () => {
                document.removeEventListener('mousemove', handleMouseMove);
                document.removeEventListener('mouseup', handleMouseUp);
            };
        }
    }, [isDragging, dragStartX, dragStartBearing, map]);

    if (!map) {
        return null;
    }

    return (
        // This column is as wide as the attribution line below it — ~300px,
        // which on a phone is most of the screen width and nearly a third of
        // its height. Almost all of that is empty space between the button
        // stacks, so the frame stays transparent to pointer events and only
        // the visible chrome opts back in.
        <div className={"absolute bottom-0 right-0 z-40 m-4 flex flex-col gap-2 items-end text-xs text-neutral-400 pointer-events-none"}>
            <div
                className={CONTROL_STACK}>
                <Popover >
                    <PopoverTrigger asChild>
                        <button type="button" className={CONTROL_BUTTON} aria-label="Kartenstil wählen">
                            <MapIcon aria-hidden />
                        </button>
                    </PopoverTrigger>
                    <PopoverContent className="w-80 border-white/[0.09] bg-[#161616]" side="left" sideOffset={20}>
                        <div className="grid grid-cols-3 gap-3">
                            {PRIMARY_MAP_STYLES.map((style) => {
                                const locked = isPlusStyle(style.id) && !canChangeStyle;

                                return (
                                    <button
                                        type="button"
                                        key={style.id}
                                        className={cn("group relative flex cursor-pointer flex-col items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#161616]", {
                                            "cursor-not-allowed": locked
                                        })}
                                        // Re-clicking the active tile must not silently drop the
                                        // chosen variant — that's what the control below is for.
                                        onClick={() => {
                                            if (style.id !== activeFamily) setStyleId(style.id);
                                        }}
                                        disabled={locked}
                                        aria-pressed={style.id === activeFamily}
                                    >

                                        <div className="relative mb-2">

                                            {
                                                locked ? (
                                                    <div className="absolute w-full h-full bg-black/50 rounded-lg flex items-center justify-center flex-col">
                                                        <Tooltip>
                                                            <TooltipTrigger asChild>
                                                                <div className="rounded-md bg-neutral-900 p-2">
                                                                    <LockIcon className="text-white size-4" />
                                                                </div>
                                                            </TooltipTrigger>
                                                            <TooltipContent>
                                                                <p>Nur mit Plus verfügbar</p>
                                                            </TooltipContent>
                                                        </Tooltip>
                                                    </div>
                                                ) : null
                                            }
                                            <Image
                                                src={stylePreviewImages[style.id]}
                                                alt={style.label}
                                                className={cn("w-full  rounded-lg border-2 border-transparent transition-colors", {
                                                    "border-sky-400": style.id === activeFamily,
                                                    "group-hover:border-white/25": style.id !== activeFamily && !locked
                                                })}
                                            />
                                        </div>

                                        <p className={cn("text-sm", style.id === activeFamily ? "font-medium text-white" : "text-neutral-300")}>{style.label}</p>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Looks available within the selected map — only rendered
                            for families that actually have more than one. */}
                        {familyVariants.length > 1 && (
                            <div className="mt-4 flex gap-1 rounded-lg border border-white/[0.07] bg-white/[0.03] p-1">
                                {familyVariants.map((variant) => (
                                    <button
                                        type="button"
                                        key={variant.id}
                                        onClick={() => setStyleId(variant.id)}
                                        aria-pressed={variant.id === styleId}
                                        className={cn(
                                            "flex-1 cursor-pointer rounded-md px-2 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60",
                                            variant.id === styleId
                                                ? "bg-white/[0.1] text-white"
                                                : "text-neutral-400 hover:bg-white/[0.04] hover:text-neutral-100",
                                        )}
                                    >
                                        {variant.variantLabel ?? variant.label}
                                    </button>
                                ))}
                            </div>
                        )}

                        <p className="mt-4 flex items-start gap-2 text-xs text-neutral-400">
                            <InfoIcon aria-hidden className="mt-px size-4 shrink-0" />
                            Bei der Hybrid- und Satellitenansicht werden Daten an Google gesendet.
                        </p>
                    </PopoverContent>
                </Popover>

                <Tooltip>
                    <TooltipTrigger asChild>
                        <button
                            type="button"
                            onClick={togglePlayers}
                            className={CONTROL_BUTTON}
                            aria-label={hidePlayers ? "Spieler einblenden" : "Spieler ausblenden"}
                        >
                            {hidePlayers ? <EyeOffIcon aria-hidden /> : <EyeIcon aria-hidden />}
                        </button>
                    </TooltipTrigger>
                    <TooltipContent side="left">
                        <p>{hidePlayers ? "Spieler einblenden" : "Spieler ausblenden"}</p>
                    </TooltipContent>
                </Tooltip>

                <Tooltip>
                    <TooltipTrigger asChild>
                        <button
                            type="button"
                            onClick={isSelectingStreetLevel ? cancelSelectingStreetLevel : startSelectingStreetLevel}
                            disabled={!canUseStreetLevel}
                            className={cn(
                                CONTROL_BUTTON,
                                isSelectingStreetLevel && "bg-sky-500/30 text-sky-100 hover:bg-sky-500/40",
                                !canUseStreetLevel && "cursor-not-allowed text-neutral-400 hover:bg-transparent",
                            )}
                            aria-pressed={isSelectingStreetLevel}
                            aria-label="Street View / Look Around"
                        >
                            {canUseStreetLevel ? (
                                <PersonStanding aria-hidden />
                            ) : (
                                <LockIcon aria-hidden />
                            )}
                        </button>
                    </TooltipTrigger>
                    <TooltipContent side="left">
                        <p>
                            {!canUseStreetLevel
                                ? "Street View / Look Around, nur mit Plus"
                                : isSelectingStreetLevel
                                    ? "Standortauswahl abbrechen"
                                    : "Street View / Look Around"}
                        </p>
                    </TooltipContent>
                </Tooltip>

            </div>
            <div
                className={CONTROL_STACK}>

                <button type="button" className={CONTROL_BUTTON}
                    aria-label="Karte nach Norden ausrichten"
                    onMouseDown={handleMouseDown}
                    // Maus: Ziehen dreht, Klicken setzt zurück (siehe handleMouseUp).
                    // detail === 0 heißt: per Tastatur ausgelöst, ohne Mausereignisse.
                    onClick={(e) => {
                        if (e.detail === 0 && !rotationBlocked) map.setBearing(0);
                    }}
                    title={rotationBlocked ? "Drehen ist in dieser Ansicht nicht möglich" : undefined}
                    style={{ cursor: rotationBlocked ? 'default' : isDragging ? 'grabbing' : 'grab' }}>
                    <div
                        className={"relative flex size-6 items-center justify-center p-1"}>
                        <div className={"w-full h-full border-2 border-foreground rounded-full"}></div>
                        <div className={"absolute top-0 left-1/2 -translate-x-1/2"} style={{
                            transform: `rotate(${-mapHeading}deg)`,
                            transition: isDragging ? "none" : "transform 0.1s",
                            transformOrigin: "50% 12px"
                        }}>
                            <div
                                className={"w-0 h-0 border-l-4 border-l-transparent border-r-4 border-r-transparent border-b-6 border-b-red-500"}></div>
                        </div>
                    </div>
                </button>

                <button type="button" className={CONTROL_BUTTON} aria-label="Hineinzoomen" onClick={() => map.zoomIn()}>
                    <PlusIcon aria-hidden />
                </button>

                <button type="button" className={CONTROL_BUTTON} aria-label="Herauszoomen" onClick={() => map.zoomOut()}>
                    <MinusIcon aria-hidden />
                </button>
            </div>

            {styleAttributions.length > 0 && <div className={"pointer-events-auto overflow-hidden rounded-lg bg-[#161616]/90 px-2 py-1 text-neutral-300"}>
                <span>
                    {styleAttributions.map((attribution, index) => (
                        <a
                            key={attribution.href}
                            href={attribution.href}
                            target="_blank"
                            rel="noreferrer"
                            className="transition-colors hover:text-white"
                        >
                            {index > 0 ? " | " : ""}
                            {attribution.label}
                        </a>
                    ))}
                </span>
            </div>}
        </div>
    )
}
