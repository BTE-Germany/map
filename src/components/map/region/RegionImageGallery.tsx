"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon, Trash2Icon, UploadCloudIcon, XIcon, Loader2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
    createRegionImageUpload,
    deleteRegionImage,
    finalizeRegionImageUpload,
    type RegionImageDTO,
} from "@/actions/region/RegionImages";
import { useRegionImages } from "@/dataHooks/regions/useRegionImages";
import SectionHeading from "@/components/common/SectionHeading";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_BYTES = 10 * 1024 * 1024;

function formatBytes(n: number): string {
    if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
    if (n >= 1024) return `${(n / 1024).toFixed(0)} KB`;
    return `${n} B`;
}

function validateFile(file: File): string | null {
    if (!ALLOWED.includes(file.type)) {
        return `Dateityp "${file.type || "unbekannt"}" nicht erlaubt. Nutze JPG, PNG, WebP oder GIF.`;
    }
    if (file.size > MAX_BYTES) {
        return `Datei ist ${formatBytes(file.size)} groß — Maximum 10 MB.`;
    }
    if (file.size === 0) return "Datei ist leer.";
    return null;
}

export default function RegionImageGallery({
    regionId,
    canUpload,
    variant = "pane",
}: {
    regionId: string;
    canUpload: boolean;
    /** `pane`: schmales Panel auf der Karte, `page`: Abschnitt der Detailseite. */
    variant?: "pane" | "page";
}) {
    const { data: images, isLoading } = useRegionImages(regionId);
    const queryClient = useQueryClient();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState<number | null>(null);
    const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

    const refresh = () => queryClient.invalidateQueries({ queryKey: ["regionImages", regionId] });

    async function uploadOne(file: File) {
        const err = validateFile(file);
        if (err) {
            toast.error(err);
            return;
        }

        setIsUploading(true);
        setUploadProgress(0);
        try {
            const { uploadUrl, key } = await createRegionImageUpload({
                regionId,
                mimeType: file.type,
                sizeBytes: file.size,
                originalName: file.name,
            });

            // PUT über XHR, damit wir Fortschritt anzeigen können
            await new Promise<void>((resolve, reject) => {
                const xhr = new XMLHttpRequest();
                xhr.open("PUT", uploadUrl);
                xhr.setRequestHeader("Content-Type", file.type);
                xhr.upload.onprogress = (e) => {
                    if (e.lengthComputable) {
                        setUploadProgress(Math.round((e.loaded / e.total) * 100));
                    }
                };
                xhr.onload = () => {
                    if (xhr.status >= 200 && xhr.status < 300) resolve();
                    else reject(new Error(`Upload fehlgeschlagen (${xhr.status})`));
                };
                xhr.onerror = () => reject(new Error("Netzwerkfehler beim Upload"));
                xhr.send(file);
            });

            await finalizeRegionImageUpload({ regionId, key, originalName: file.name });
            toast.success(`"${file.name}" hochgeladen`);
            await refresh();
        } catch (e: any) {
            toast.error(e?.message ?? "Upload fehlgeschlagen");
        } finally {
            setIsUploading(false);
            setUploadProgress(null);
        }
    }

    async function handleFiles(files: FileList | File[]) {
        const arr = Array.from(files);
        for (const f of arr) {
            // sequentiell, damit der Server-Cap sauber greift
            await uploadOne(f);
        }
    }

    async function performDelete(imageId: string) {
        setDeletingId(imageId);
        try {
            await deleteRegionImage(imageId);
            toast.success("Bild gelöscht");
            if (lightboxIdx !== null) setLightboxIdx(null);
            await refresh();
        } catch (e: any) {
            toast.error(e?.message ?? "Löschen fehlgeschlagen");
        } finally {
            setDeletingId(null);
            setConfirmDeleteId(null);
        }
    }

    const confirmImage = confirmDeleteId
        ? images?.find((i) => i.id === confirmDeleteId) ?? null
        : null;

    const hasImages = !!images && images.length > 0;

    // Ohne Bilder und ohne Upload-Recht gibt es im schmalen Kartenpanel nichts zu zeigen.
    if (variant === "pane" && !isLoading && !hasImages && !canUpload) return null;

    const uploadButton = canUpload && (hasImages || isUploading) && (
        <Button
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
        >
            {isUploading ? (
                <>
                    <Loader2 className="animate-spin motion-reduce:animate-none" />
                    <span className="tabular-nums">{uploadProgress !== null ? `${uploadProgress} %` : "Lädt…"}</span>
                </>
            ) : (
                <>
                    <PlusIcon />
                    Hochladen
                </>
            )}
        </Button>
    );

    const gridClass = variant === "page" ? "grid grid-cols-2 gap-2 sm:grid-cols-3" : "grid grid-cols-3 gap-1.5";

    return (
        <section
            aria-label="Bilder"
            className={cn("space-y-4 rounded-xl", isDragging && "outline-2 outline-offset-8 outline-sky-400/60")}
            onDragOver={(e) => {
                if (!canUpload) return;
                e.preventDefault();
                setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
                if (!canUpload) return;
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files?.length) handleFiles(e.dataTransfer.files);
            }}
        >
            {variant === "page" ? (
                <SectionHeading id="bilder" title="Bilder" actions={uploadButton} />
            ) : (
                <div className="flex items-center justify-between gap-3">
                    <h2 className="text-sm font-medium text-white">Bilder</h2>
                    {uploadButton}
                </div>
            )}

            {isLoading ? (
                <div className={gridClass} aria-hidden>
                    {Array.from({ length: 3 }).map((_, i) => (
                        <div key={i} className="aspect-[4/3] animate-pulse rounded-lg bg-white/[0.05] motion-reduce:animate-none" />
                    ))}
                </div>
            ) : !hasImages ? (
                canUpload ? (
                    <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploading}
                        className="flex w-full flex-col items-center gap-1.5 rounded-xl border border-dashed border-white/[0.14] px-4 py-9 text-sm text-neutral-200 transition-colors hover:border-sky-400/50 hover:bg-white/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60 disabled:opacity-50"
                    >
                        <UploadCloudIcon aria-hidden className="mb-1 size-6 text-neutral-400" />
                        Zeig, was hier entstanden ist
                        <span className="text-neutral-400">Bild ablegen oder auswählen. JPG, PNG, WebP oder GIF bis 10 MB.</span>
                    </button>
                ) : (
                    <p className="rounded-xl border border-dashed border-white/[0.1] px-4 py-9 text-center text-sm text-neutral-400">
                        Zu dieser Region gibt es noch keine Bilder.
                    </p>
                )
            ) : (
                <div className={gridClass}>
                    {images!.map((img, idx) => (
                        <button
                            key={img.id}
                            type="button"
                            onClick={() => setLightboxIdx(idx)}
                            aria-label={`Bild ${idx + 1} von ${images!.length} vergrößern`}
                            className="group relative aspect-[4/3] overflow-hidden rounded-lg bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                        >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={img.url}
                                alt=""
                                className="absolute inset-0 size-full object-cover transition-[filter] duration-200 group-hover:brightness-110"
                                loading="lazy"
                            />
                        </button>
                    ))}
                </div>
            )}

            {canUpload && (
                <input
                    ref={fileInputRef}
                    type="file"
                    accept={ALLOWED.join(",")}
                    multiple
                    className="hidden"
                    onChange={(e) => {
                        if (e.target.files?.length) handleFiles(e.target.files);
                        e.target.value = "";
                    }}
                />
            )}

            <AnimatePresence>
                {lightboxIdx !== null && images && images[lightboxIdx] && (
                    <Lightbox
                        image={images[lightboxIdx]}
                        total={images.length}
                        index={lightboxIdx}
                        // Solange die Löschabfrage offen ist, gehört Escape ihr.
                        onClose={() => {
                            if (confirmDeleteId === null) setLightboxIdx(null);
                        }}
                        onPrev={() => setLightboxIdx((i) => (i === null ? null : (i - 1 + images.length) % images.length))}
                        onNext={() => setLightboxIdx((i) => (i === null ? null : (i + 1) % images.length))}
                        canDelete={canUpload}
                        onDelete={() => setConfirmDeleteId(images[lightboxIdx].id)}
                        isDeleting={deletingId === images[lightboxIdx].id}
                    />
                )}
            </AnimatePresence>

            <AlertDialog
                open={confirmDeleteId !== null}
                onOpenChange={(open) => {
                    if (!open && deletingId === null) setConfirmDeleteId(null);
                }}
            >
                <AlertDialogContent className="z-[110]" overlayClassName="z-[110]">
                    <AlertDialogHeader>
                        <AlertDialogTitle>Bild löschen?</AlertDialogTitle>
                        <AlertDialogDescription>
                            {confirmImage?.originalName
                                ? `"${confirmImage.originalName}" wird unwiderruflich gelöscht.`
                                : "Das Bild wird unwiderruflich gelöscht."}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={deletingId !== null}>
                            Abbrechen
                        </AlertDialogCancel>
                        <AlertDialogAction
                            disabled={deletingId !== null}
                            onClick={(e) => {
                                e.preventDefault();
                                if (confirmDeleteId) performDelete(confirmDeleteId);
                            }}
                            className="bg-red-500 hover:bg-red-600 focus-visible:ring-red-500/40"
                        >
                            {deletingId !== null ? (
                                <>
                                    <Loader2 size={14} className="animate-spin mr-2" />
                                    Löschen…
                                </>
                            ) : (
                                "Löschen"
                            )}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </section>
    );
}

function Lightbox({
    image,
    total,
    index,
    onClose,
    onPrev,
    onNext,
    canDelete,
    onDelete,
    isDeleting,
}: {
    image: RegionImageDTO;
    total: number;
    index: number;
    onClose: () => void;
    onPrev: () => void;
    onNext: () => void;
    canDelete: boolean;
    onDelete: () => void;
    isDeleting: boolean;
}) {
    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                onClose();
            } else if (total <= 1) {
                return;
            } else if (event.key === "ArrowLeft") {
                event.preventDefault();
                onPrev();
            } else if (event.key === "ArrowRight") {
                event.preventDefault();
                onNext();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [onClose, onNext, onPrev, total]);

    if (!mounted) return null;

    return createPortal(
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="dialog"
            aria-modal="true"
            aria-label={`Bild ${index + 1} von ${total}`}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90"
            onClick={onClose}
        >
            <button
                aria-label="Bildergalerie schließen"
                onClick={(e) => {
                    e.stopPropagation();
                    onClose();
                }}
                autoFocus
                className="absolute right-4 top-4 z-10 rounded-lg bg-white/10 p-2.5 transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
                <XIcon size={18} className="text-white" />
            </button>

            {canDelete && (
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        onDelete();
                    }}
                    disabled={isDeleting}
                    className="absolute left-4 top-4 z-10 flex items-center gap-2 rounded-lg bg-red-500/20 px-3 py-2.5 text-sm font-medium text-red-200 transition-colors hover:bg-red-500/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 disabled:opacity-50"
                >
                    {isDeleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2Icon size={14} />}
                    Löschen
                </button>
            )}

            <motion.img
                key={image.id}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                src={image.url}
                alt={image.originalName ?? ""}
                className="max-w-[92vw] max-h-[78vh] object-contain rounded-lg"
                onClick={(e) => e.stopPropagation()}
            />

            <div
                className="absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-lg bg-neutral-900 p-1 text-sm text-neutral-200"
                onClick={(e) => e.stopPropagation()}
            >
                <button
                    aria-label="Vorheriges Bild"
                    onClick={onPrev}
                    disabled={total <= 1}
                    className="rounded-md p-2 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:cursor-not-allowed disabled:opacity-30"
                >
                    <ChevronLeftIcon className="size-5" />
                </button>
                <span className="min-w-16 text-center tabular-nums">
                    {index + 1} von {total}
                </span>
                <button
                    aria-label="Nächstes Bild"
                    onClick={onNext}
                    disabled={total <= 1}
                    className="rounded-md p-2 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:cursor-not-allowed disabled:opacity-30"
                >
                    <ChevronRightIcon className="size-5" />
                </button>
            </div>
        </motion.div>,
        document.body
    );
}
