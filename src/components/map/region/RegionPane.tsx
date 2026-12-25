import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AlertTriangleIcon, Loader2, NavigationIcon, PencilRulerIcon, Trash2Icon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { teleportToRegion } from "@/actions/teleport/Teleport";
import { deleteRegion } from "@/actions/region/DeleteRegion";
import {
    AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
    AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useMap } from "@vis.gl/react-maplibre";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import useRegionShapeEdit from "@/stores/RegionShapeEditStore";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { useRegion } from "@/dataHooks/regions/useRegion";
import useRegionPane, { closeRegionPane } from "@/stores/RegionPaneStore";
import { useMcUser } from "@/dataHooks/minecraft/useMcUser";
import SanitizedHtml from "@/components/common/SanitizedHtml";
import { useSession } from "next-auth/react";
import type { LandUseStats } from "@/db/schema";
import { placeLabel } from "@/lib/regionMeta";
import useUserSettings, { formatAreaWithMode } from "@/stores/UserSettingsStore";
import RegionImageGallery from "@/components/map/region/RegionImageGallery";
import Region3DMap from "@/components/map/region/Region3DMap";
import { scoreRegion } from "@/lib/scoring";
import { formatDate, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { TeamMemberLink } from "@/components/region/BuilderTeam";
import LanduseBreakdown from "@/components/region/LanduseBreakdown";
import { RegionStatus } from "@/components/region/RegionStatus";

type BoundsTuple = [number, number, number, number];

const isFiniteBounds = (bounds: BoundsTuple): boolean => {
    return bounds.every((value) => Number.isFinite(value));
};

/** Teammitglied, dessen Name erst nachgeladen wird. */
function PaneTeamMember({ uuid, creator }: { uuid: string; creator: boolean }) {
    const { data, isLoading } = useMcUser(uuid);

    if (isLoading) {
        return (
            <div aria-hidden className="flex items-center gap-3 py-1.5">
                <div className={cn(SKELETON, "size-8")} />
                <div className={cn(SKELETON, "h-4 w-28")} />
            </div>
        );
    }

    return (
        <TeamMemberLink
            creator={creator}
            member={{
                uuid,
                username: data?.username ?? uuid.slice(0, 8),
                avatar: data?.avatar ?? `https://minotar.net/helm/${uuid}`,
            }}
        />
    );
}

const SKELETON = "animate-pulse rounded-md bg-white/[0.07] motion-reduce:animate-none";

function PaneSection({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <section className="space-y-3">
            <h2 className="text-sm font-medium text-white">{title}</h2>
            {children}
        </section>
    );
}

function Figure({ label, value, unit, detail }: { label: string; value: string; unit?: string; detail?: string }) {
    return (
        <div className="min-w-0 px-4 first:pl-0 last:pr-0">
            <dt className="text-sm text-neutral-400">{label}</dt>
            <dd className="mt-1 text-xl font-semibold tracking-tight tabular-nums text-white sm:text-2xl">
                {value}
                {unit && <span className="ml-1 text-sm font-medium text-neutral-300">{unit}</span>}
            </dd>
            {detail && <dd className="mt-0.5 text-sm tabular-nums text-neutral-400">{detail}</dd>}
        </div>
    );
}

export default function RegionPane() {
    const regionPageStore = useRegionPane();
    const reduceMotion = useReducedMotion();
    const { data: sessionData } = useSession();

    const { mainMap: map } = useMap();
    const { data: region, isLoading } = useRegion(regionPageStore.region);

    const isCreator = sessionData?.user?.minecraft_uuid === region?.creatorUUID;
    const roles = sessionData?.user.realm_access?.roles ?? [];
    const isAdmin = hasPermission(roles, PERMISSIONS.REGIONS_EDIT);
    const canEditShape = (isCreator || isAdmin) && !isLoading;
    const can3D = hasPermission(roles, PERMISSIONS.MAP_3D_VIEW);
    const hasMcLink = !!sessionData?.user?.minecraft_uuid;
    const canDelete = (isCreator || isAdmin) && !isLoading;
    const [isTeleporting, setIsTeleporting] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const queryClient = useQueryClient();

    async function handleDelete() {
        if (!region) return;
        setIsDeleting(true);
        try {
            await deleteRegion(region.id);
            toast.success("Region gelöscht.");
            setConfirmDelete(false);
            regionPageStore.setOpen(false);
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["regions"] }),
                queryClient.invalidateQueries({ queryKey: ["regions_geojson"] }),
                queryClient.invalidateQueries({ queryKey: ["region", region.id] }),
            ]);
        } catch (e: unknown) {
            toast.error(e instanceof Error ? e.message : "Löschen fehlgeschlagen");
        } finally {
            setIsDeleting(false);
        }
    }

    async function handleTeleport() {
        if (!region) return;
        setIsTeleporting(true);
        try {
            await teleportToRegion(region.id);
            toast.success("Teleport-Anfrage gesendet — wechsle in den Server.");
        } catch (e: unknown) {
            toast.error(e instanceof Error ? e.message : "Teleport fehlgeschlagen");
        } finally {
            setIsTeleporting(false);
        }
    }
    const shapeEdit = useRegionShapeEdit();
    // Fit the camera once per opened region. Switching to another region or a
    // refetch after an edit must not yank the map around. Flying back on close
    // is opt-in and lives in closeRegionPane.
    const fittedRegionId = useRef<string | null>(null);

    useEffect(() => {
        if (!regionPageStore.open) {
            fittedRegionId.current = null;
            return;
        }

        if (region && map && fittedRegionId.current !== region.id) {
            fittedRegionId.current = region.id;

            const coordinates = region.polygon;
            if (coordinates && coordinates.length > 0) {
                const lats = coordinates.map((coord: number[]) => coord[0]);
                const lngs = coordinates.map((coord: number[]) => coord[1]);

                const minLat = Math.min(...lats);
                const maxLat = Math.max(...lats);
                const minLng = Math.min(...lngs);
                const maxLng = Math.max(...lngs);

                const offsetLng = (maxLng - minLng) * 0.2;

                const bounds: BoundsTuple = [
                    minLng - offsetLng,
                    minLat,
                    maxLng + offsetLng,
                    maxLat,
                ];

                if (!isFiniteBounds(bounds)) return;

                const padding = 100;
                const isMobile = window.innerWidth < 768;
                map.fitBounds(bounds, {
                    padding: isMobile
                        ? {
                              top: padding,
                              bottom: window.innerHeight * 0.55 + 20,
                              left: 40,
                              right: 40,
                          }
                        : {
                              top: padding + 50,
                              bottom: padding,
                              left: Math.min(window.innerWidth * 0.4, 480) + padding,
                              right: padding,
                          },
                    duration: 1000,
                });
            }
        }
    }, [regionPageStore.open, region, map]);

    const { areaUnit, show3DMap } = useUserSettings();

    const area = region?.area ? parseFloat(region.area) : 0;
    const formattedArea = formatAreaWithMode(area, areaUnit);
    const regionScore = region ? scoreRegion(region) : null;
    const createdAt = region?.createdAt ? new Date(region.createdAt) : null;
    const modifiedAt = region?.modifiedAt ? new Date(region.modifiedAt) : null;
    const showModified =
        modifiedAt &&
        createdAt &&
        Math.abs(modifiedAt.getTime() - createdAt.getTime()) > 60_000;

    return (
        <>
            <AnimatePresence>
                {regionPageStore.open && (
                    <motion.div
                        key="region-pane"
                        role="complementary"
                        aria-label="Region"
                        aria-busy={isLoading}
                        className="absolute inset-x-0 bottom-0 z-50 h-[min(85vh,720px)] p-2 md:inset-x-auto md:bottom-auto md:left-0 md:top-0 md:h-full md:w-[min(40%,480px)] md:p-4"
                        initial={{ opacity: 0, y: reduceMotion ? 0 : 24 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: reduceMotion ? 0 : 24 }}
                        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    >
                        <div className="flex h-full w-full flex-col overflow-hidden rounded-2xl border border-white/[0.09] bg-[#161616] shadow-xl shadow-black/40">
                            {/* Kopf bleibt stehen, damit Schließen auch nach dem Scrollen erreichbar ist. */}
                            <div className="flex items-start justify-between gap-4 border-b border-white/[0.07] px-5 pb-4 pt-4 md:px-6 md:pt-5">
                                <div className="min-w-0">
                                    {region && !isLoading ? (
                                        <>
                                            <h1 className="line-clamp-2 text-xl font-bold leading-snug tracking-tight text-white text-balance md:text-2xl">
                                                {region.address || region.city || "Region"}
                                            </h1>
                                            <p className="mt-1 text-sm text-neutral-400">
                                                {placeLabel(region.city, region.state)}
                                            </p>
                                        </>
                                    ) : isLoading ? (
                                        <div className="space-y-2 pt-1">
                                            <span className="sr-only">Region wird geladen</span>
                                            <div className={cn(SKELETON, "h-7 w-56")} />
                                            <div className={cn(SKELETON, "h-4 w-36")} />
                                        </div>
                                    ) : (
                                        <h1 className="text-xl font-bold text-white">Region nicht gefunden</h1>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => closeRegionPane(map)}
                                    aria-label="Region schließen"
                                    className="-mr-1.5 shrink-0 rounded-lg p-2 text-neutral-300 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60"
                                >
                                    <XIcon aria-hidden className="size-5" />
                                </button>
                            </div>

                            <div className="scrollbar-thin flex-1 overflow-y-auto overscroll-contain px-5 py-5 md:px-6">
                                {isLoading && (
                                    <div aria-hidden className="space-y-6">
                                        <div className={cn(SKELETON, "h-5 w-24")} />
                                        <div className={cn(SKELETON, "h-14 w-full")} />
                                        <div className={cn(SKELETON, "h-9 w-full")} />
                                        <div className={cn(SKELETON, "h-24 w-full")} />
                                    </div>
                                )}

                                {!isLoading && !region && (
                                    <p className="text-sm text-neutral-300">
                                        Diese Region gibt es nicht mehr oder sie konnte nicht geladen werden.
                                    </p>
                                )}

                                {!isLoading && region && (
                                    <div className="space-y-7">
                                        <div className="space-y-5">
                                            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                                                <RegionStatus
                                                    type={region.type}
                                                    finished={region.finished}
                                                    className="font-medium text-neutral-100"
                                                />
                                                {isCreator && <span className="text-neutral-400">Deine Region</span>}
                                            </p>

                                            <dl className="grid grid-cols-3 divide-x divide-white/[0.07]">
                                                <Figure label="Fläche" value={formattedArea.value} unit={formattedArea.unit} />
                                                <Figure label="Gebäude" value={formatNumber(region.buildings ?? 0)} />
                                                <Figure
                                                    label="Punkte"
                                                    value={formatNumber(regionScore?.total ?? 0)}
                                                    detail={
                                                        regionScore && regionScore.team.length > 1
                                                            ? `${formatNumber(regionScore.perBuilder)} je Builder`
                                                            : undefined
                                                    }
                                                />
                                            </dl>

                                            <div className="grid gap-2 sm:auto-cols-fr sm:grid-flow-col">
                                                <Button asChild>
                                                    <Link href={`/region/${region.id}`}>Alle Details</Link>
                                                </Button>
                                                {hasMcLink && (
                                                    <Button variant="outline" onClick={handleTeleport} disabled={isTeleporting}>
                                                        {isTeleporting ? (
                                                            <Loader2 className="animate-spin motion-reduce:animate-none" />
                                                        ) : (
                                                            <NavigationIcon aria-hidden />
                                                        )}
                                                        {isTeleporting ? "Wird gesendet…" : "Hinteleportieren"}
                                                    </Button>
                                                )}
                                            </div>
                                        </div>

                                        {/* Plots und Events haben kein festes Bauteam. */}
                                        {region.type === "default" && (
                                            <PaneSection title="Gebaut von">
                                                <ul className="space-y-0.5">
                                                    {[region.creatorUUID, ...(region.builders ?? []).filter((b) => b !== region.creatorUUID)].map(
                                                        (uuid) => (
                                                            <li key={uuid}>
                                                                <PaneTeamMember uuid={uuid} creator={uuid === region.creatorUUID} />
                                                            </li>
                                                        ),
                                                    )}
                                                </ul>
                                            </PaneSection>
                                        )}

                                        {region.description && (
                                            <PaneSection title="Beschreibung">
                                                <SanitizedHtml
                                                    html={region.description}
                                                    className="text-sm leading-relaxed text-neutral-300"
                                                />
                                            </PaneSection>
                                        )}

                                        <RegionImageGallery regionId={region.id} canUpload={canEditShape} />

                                        {region.landuse && (
                                            <PaneSection title="Flächennutzung">
                                                <LanduseBreakdown
                                                    landuse={region.landuse as LandUseStats}
                                                    totalArea={area}
                                                    caption="Flächennutzung dieser Region"
                                                    format={(value) => {
                                                        const formatted = formatAreaWithMode(value, areaUnit);
                                                        return `${formatted.value} ${formatted.unit}`;
                                                    }}
                                                />
                                            </PaneSection>
                                        )}

                                        {can3D && show3DMap && <Region3DMap polygon={region.polygon as [number, number][]} />}

                                        {(canEditShape || canDelete) && (
                                            <PaneSection title="Verwalten">
                                                <div className="flex flex-wrap gap-2">
                                                    {canEditShape && (
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() => {
                                                                shapeEdit.startEditing(region.id, region.polygon as [number, number][]);
                                                                regionPageStore.setOpen(false);
                                                            }}
                                                        >
                                                            <PencilRulerIcon aria-hidden />
                                                            Form bearbeiten
                                                        </Button>
                                                    )}
                                                    {canDelete && (
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() => setConfirmDelete(true)}
                                                            disabled={isDeleting}
                                                            className="text-red-300 hover:bg-red-500/15 hover:text-red-200 dark:hover:bg-red-500/15"
                                                        >
                                                            {isDeleting ? (
                                                                <Loader2 className="animate-spin motion-reduce:animate-none" />
                                                            ) : (
                                                                <Trash2Icon aria-hidden />
                                                            )}
                                                            {isDeleting ? "Wird gelöscht…" : "Region löschen"}
                                                        </Button>
                                                    )}
                                                </div>
                                            </PaneSection>
                                        )}

                                        <p className="border-t border-white/[0.07] pt-4 text-sm text-neutral-400">
                                            Erstellt am {formatDate(createdAt)}
                                            {showModified && <>, zuletzt geändert am {formatDate(modifiedAt)}</>}
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            <AlertDialog open={confirmDelete} onOpenChange={(open) => !open && setConfirmDelete(false)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2">
                            <AlertTriangleIcon className="size-4 text-red-400" />
                            Region wirklich löschen?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            <strong>{region?.address || "Diese Region"}</strong> wird unwiderruflich entfernt —
                            inklusive aller hochgeladenen Bilder. Diese Aktion lässt sich nicht rückgängig machen.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={isDeleting}>Abbrechen</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={handleDelete}
                            disabled={isDeleting}
                            className="bg-red-500 hover:bg-red-600 text-white"
                        >
                            {isDeleting ? "Wird gelöscht…" : "Endgültig löschen"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
