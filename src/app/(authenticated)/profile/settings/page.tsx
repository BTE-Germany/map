"use client";

import { useEffect, useRef, useState } from "react";
import { LockIcon, RotateCcwIcon } from "lucide-react";
import { PANEL } from "@/components/common/panel";
import SectionHeading from "@/components/common/SectionHeading";
import { usePrivacy } from "@/dataHooks/privacy/usePrivacy";
import { useSession } from "next-auth/react";
import { cn } from "@/lib/utils";
import useUserSettings, {
    DEFAULT_REGION_COLORS,
    isDefaultRegionColors,
    type AreaUnitMode,
    type RegionColorKey,
} from "@/stores/UserSettingsStore";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/* ─── Section registry ──────────────────────────────────────────── */

const SECTIONS = [
    { id: "einheiten", label: "Einheiten" },
    { id: "regionenfarben", label: "Regionenfarben" },
    { id: "karte", label: "Karte" },
    { id: "3d-ansicht", label: "3D-Ansicht" },
    { id: "datenschutz", label: "Datenschutz" },
    // Add more sections here as the settings page grows.
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

/* ─── Area unit option cards ────────────────────────────────────── */

const AREA_UNIT_OPTIONS: {
    value: AreaUnitMode;
    title: string;
    description: string;
    examples: string[];
}[] = [
        {
            value: "simple",
            title: "Einfach",
            description: "Nur m² und km². Ideal für einen schnellen Überblick.",
            examples: ["850 m²", "0,42 km²"],
        },
        {
            value: "full",
            title: "Vollständig",
            description: "m², ha und km². Zeigt die passende Einheit je nach Größenordnung.",
            examples: ["850 m²", "6,7 ha", "1,20 km²"],
        },
    ];

/* ─── Floating table of contents ───────────────────────────────── */

function TableOfContents({ activeId }: { activeId: SectionId | null }) {
    return (
        <aside className="hidden w-48 shrink-0 lg:block">
            <nav aria-label="Einstellungen" className="sticky top-10 -ml-3 space-y-0.5">
                {SECTIONS.map(({ id, label }) => (
                    <a
                        key={id}
                        href={`#${id}`}
                        aria-current={activeId === id ? "true" : undefined}
                        className={cn(
                            "block rounded-lg px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60",
                            activeId === id
                                ? "bg-white/[0.07] font-medium text-white"
                                : "text-neutral-400 hover:bg-white/[0.04] hover:text-neutral-100"
                        )}
                    >
                        {label}
                    </a>
                ))}
            </nav>
        </aside>
    );
}

/* ─── Reusable section wrapper ──────────────────────────────────── */

/** Heading above one panel; the panel's children are divided rows. */
function SettingsSection({
    id,
    title,
    description,
    footer,
    children,
}: {
    id: SectionId;
    title: string;
    description: string;
    footer?: React.ReactNode;
    children: React.ReactNode;
}) {
    return (
        <section aria-labelledby={`${id}-titel`} id={id} className="scroll-mt-10 space-y-4">
            <SectionHeading id={`${id}-titel`} title={title} description={description} />
            <div className={`${PANEL} divide-y divide-white/[0.06] overflow-hidden`}>{children}</div>
            {footer}
        </section>
    );
}

/* ─── Option card ───────────────────────────────────────────────── */

/**
 * One choice inside a `<RadioGroup>`. The label covers the whole card so a click
 * anywhere selects it, while the group keeps real radio semantics: one tab stop
 * for the group and arrow keys between the options.
 *
 * The item is a *sibling* of the label rather than nested inside it: a control
 * wrapped in its own `<label for>` gets every activation re-dispatched back to
 * it by the label, so keep the two next to each other.
 */
function OptionCard<T extends string>({
    value,
    selected,
    title,
    description,
    badge,
}: {
    value: T;
    selected: boolean;
    title: string;
    description: string;
    badge?: React.ReactNode;
}) {
    const id = `option-${value}`;

    return (
        <div
            className={cn(
                "relative transition-colors duration-150",
                selected ? "bg-white/[0.04]" : "hover:bg-white/[0.02]"
            )}
        >
            <RadioGroupItem id={id} value={value} className="absolute left-5 top-[1.15rem] border-neutral-500 data-[state=checked]:border-sky-400 [&_svg]:fill-sky-400" />

            <Label htmlFor={id} className="block cursor-pointer py-4 pl-12 pr-5 font-normal">
                <p className="text-sm font-medium text-neutral-100">{title}</p>
                <p className="mt-1 text-sm leading-normal text-neutral-400">{description}</p>
                {badge && <div className="mt-2.5">{badge}</div>}
            </Label>
        </div>
    );
}

/* ─── Toggle row ────────────────────────────────────────────────── */

function ToggleRow({
    label,
    description,
    checked,
    disabled,
    locked,
    onChange,
    badge,
}: {
    label: string;
    description: string;
    checked: boolean;
    disabled?: boolean;
    locked?: boolean;
    onChange: (v: boolean) => void;
    badge?: React.ReactNode;
}) {
    return (
        <div className="flex items-start gap-5 px-5 py-4">
            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium text-neutral-100">{label}</p>
                    {badge}
                </div>
                <p className="mt-1 max-w-[65ch] text-sm text-neutral-400">{description}</p>
            </div>

            {locked ? (
                <Tooltip>
                    <TooltipTrigger asChild>
                        <button
                            type="button"
                            aria-disabled
                            aria-label={`${label}: nur mit Plus verfügbar`}
                            className="mt-0.5 flex size-7 shrink-0 cursor-not-allowed items-center justify-center rounded-md bg-white/[0.06] text-neutral-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60"
                        >
                            <LockIcon aria-hidden className="size-3.5" />
                        </button>
                    </TooltipTrigger>
                    <TooltipContent>
                        <p>Nur mit Plus verfügbar</p>
                    </TooltipContent>
                </Tooltip>
            ) : (
                <Switch
                    checked={checked}
                    disabled={disabled}
                    onCheckedChange={onChange}
                    aria-label={label}
                    className="mt-0.5 data-[state=checked]:bg-sky-600 dark:data-[state=unchecked]:bg-neutral-600"
                />
            )}
        </div>
    );
}

/* ─── Region colours ────────────────────────────────────────────── */

const REGION_COLOR_OPTIONS: {
    key: RegionColorKey;
    title: string;
    description: string;
}[] = [
        {
            key: "finished",
            title: "Fertig",
            description: "Diese Regionen sind bereits vollständig gebaut.",
        },
        {
            key: "inProgress",
            title: "Im Bau",
            description: "In diesen Regionen wird aktuell noch gebaut.",
        },
        {
            key: "plot",
            title: "Plot",
            description: "Für Plots vorgesehen und noch nicht vollständig gebaut.",
        },
        {
            key: "event",
            title: "Event",
            description: "In diesen Regionen haben Bauevents stattgefunden.",
        },
    ];

/** Preview in the same shape the map draws: 35 % fill inside a solid outline. */
function RegionSwatch({ color }: { color: string }) {
    return (
        <span
            aria-hidden
            className="relative block size-9 shrink-0 overflow-hidden rounded-md border-2"
            style={{ borderColor: color }}
        >
            <span className="absolute inset-0 opacity-35" style={{ backgroundColor: color }} />
        </span>
    );
}

function RegionColorRow({
    title,
    description,
    color,
    isDefault,
    onChange,
    onReset,
}: {
    title: string;
    description: string;
    color: string;
    isDefault: boolean;
    onChange: (color: string) => void;
    onReset: () => void;
}) {
    const inputId = `region-color-${title.replace(/\s+/g, "-").toLowerCase()}`;

    return (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
            <RegionSwatch color={color} />

            <div className="min-w-0 flex-1">
                <Label htmlFor={inputId} className="cursor-pointer text-sm font-medium text-neutral-100">
                    {title}
                </Label>
                <p className="mt-1 text-sm text-neutral-400">{description}</p>
            </div>

            <div className="ml-auto flex items-center gap-2">
                <span className="hidden font-mono text-xs tabular-nums text-neutral-400 sm:inline">{color}</span>
                <Input
                    id={inputId}
                    type="color"
                    value={color}
                    onChange={(e) => onChange(e.target.value)}
                    className="h-9 w-12 cursor-pointer p-1"
                />
                <Tooltip>
                    <TooltipTrigger asChild>
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            disabled={isDefault}
                            onClick={onReset}
                            aria-label={`Farbe für „${title}“ auf den Standard zurücksetzen`}
                        >
                            <RotateCcwIcon />
                        </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                        <p>{isDefault ? "Standardfarbe" : "Auf Standard zurücksetzen"}</p>
                    </TooltipContent>
                </Tooltip>
            </div>
        </div>
    );
}

/* ─── Example pills ─────────────────────────────────────────────── */

function ExamplePills({ examples }: { examples: string[] }) {
    return (
        <div className="flex flex-wrap gap-1.5">
            {examples.map((ex) => (
                <span
                    key={ex}
                    className="rounded-md bg-white/[0.06] px-2 py-0.5 text-xs tabular-nums text-neutral-300"
                >
                    {ex}
                </span>
            ))}
        </div>
    );
}

/* ─── Main page ─────────────────────────────────────────────────── */

export default function SettingsPage() {
    const {
        areaUnit, setAreaUnit,
        show3DMap, setShow3DMap,
        restoreViewOnClose, setRestoreViewOnClose,
        regionColors, setRegionColor, resetRegionColors,
    } = useUserSettings();
    const colorsAreDefault = isDefaultRegionColors(regionColors);
    const { data: session } = useSession();
    const roles = session?.user.realm_access?.roles ?? [];
    const canUse3D = hasPermission(roles, PERMISSIONS.MAP_3D_VIEW);
    const privacy = usePrivacy();
    const [activeSection, setActiveSection] = useState<SectionId | null>(SECTIONS[0].id);

    /* Scroll-spy via IntersectionObserver */
    const observerRef = useRef<IntersectionObserver | null>(null);

    useEffect(() => {
        observerRef.current?.disconnect();
        const observer = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (entry.isIntersecting) {
                        setActiveSection(entry.target.id as SectionId);
                    }
                }
            },
            { rootMargin: "-30% 0px -60% 0px" }
        );
        SECTIONS.forEach(({ id }) => {
            const el = document.getElementById(id);
            if (el) observer.observe(el);
        });
        observerRef.current = observer;
        return () => observer.disconnect();
    }, []);

    return (
        <div>
            <h2 className="sr-only">Einstellungen</h2>
            <div className="flex gap-12">
                <TableOfContents activeId={activeSection} />

                {/* Settings content */}
                <div className="min-w-0 max-w-3xl flex-1 space-y-14">
                    {/* ── Einheiten ───────────────────────────────── */}
                    <SettingsSection
                        id="einheiten"
                        title="Einheiten"
                        description="Lege fest, in welcher Einheit Flächen angezeigt werden."
                    >
                        <RadioGroup
                            value={areaUnit}
                            onValueChange={(value) => setAreaUnit(value as AreaUnitMode)}
                            className="gap-0 divide-y divide-white/[0.06]"
                        >
                            {AREA_UNIT_OPTIONS.map((opt) => (
                                <OptionCard
                                    key={opt.value}
                                    value={opt.value}
                                    selected={areaUnit === opt.value}
                                    title={opt.title}
                                    description={opt.description}
                                    badge={<ExamplePills examples={opt.examples} />}
                                />
                            ))}
                        </RadioGroup>
                    </SettingsSection>

                    {/* ── Regionenfarben ──────────────────────────── */}
                    <SettingsSection
                        id="regionenfarben"
                        title="Regionenfarben"
                        description="Lege fest, in welchen Farben die Regionen auf der Karte gezeichnet werden."
                        footer={
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <p className="text-sm text-neutral-400">
                                    Änderungen gelten sofort und nur in diesem Browser.
                                </p>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={colorsAreDefault}
                                    onClick={resetRegionColors}
                                >
                                    <RotateCcwIcon />
                                    Alle zurücksetzen
                                </Button>
                            </div>
                        }
                    >
                        {REGION_COLOR_OPTIONS.map((opt) => (
                            <RegionColorRow
                                key={opt.key}
                                title={opt.title}
                                description={opt.description}
                                color={regionColors[opt.key]}
                                isDefault={regionColors[opt.key] === DEFAULT_REGION_COLORS[opt.key]}
                                onChange={(color) => setRegionColor(opt.key, color)}
                                onReset={() => setRegionColor(opt.key, DEFAULT_REGION_COLORS[opt.key])}
                            />
                        ))}
                    </SettingsSection>

                    {/* ── Karte ───────────────────────────────────── */}
                    <SettingsSection
                        id="karte"
                        title="Karte"
                        description="Lege fest, wie sich die Karte beim Öffnen und Schließen von Regionen verhält."
                    >
                        <ToggleRow
                            label="Beim Schließen zur vorherigen Ansicht zurückkehren"
                            description="Schließt du eine Region, die du auf der Karte angeklickt hast, springt die Karte zurück zu dem Ausschnitt, den du vor dem Klick gesehen hast."
                            checked={restoreViewOnClose}
                            onChange={setRestoreViewOnClose}
                        />
                    </SettingsSection>

                    {/* ── 3D-Ansicht ──────────────────────────────── */}
                    <SettingsSection
                        id="3d-ansicht"
                        title="3D-Ansicht"
                        description="Zeige zu jeder Region eine fotorealistische 3D-Karte von Google."
                    >
                        <ToggleRow
                            label="3D-Karte bei Regionen anzeigen"
                            description={
                                canUse3D
                                    ? "Lädt zu jeder geöffneten Region eine 3D-Karte mit ihrem Umriss. Dabei werden Daten an Google gesendet."
                                    : "Mit dem Plus-Rang kannst du Regionen als 3D-Luftbild ansehen."
                            }
                            checked={canUse3D && show3DMap}
                            locked={!canUse3D}
                            onChange={setShow3DMap}
                            badge={
                                <span className="rounded-md bg-amber-400/15 px-1.5 py-0.5 text-xs font-medium text-amber-300">
                                    Plus
                                </span>
                            }
                        />
                    </SettingsSection>

                    {/* ── Datenschutz ─────────────────────────────── */}
                    <SettingsSection
                        id="datenschutz"
                        title="Datenschutz"
                        description="Lege fest, welche Daten andere Spieler von dir auf der Karte sehen können."
                    >
                        <ToggleRow
                            label="Eigene Position auf der Karte verbergen"
                            description="Wenn aktiviert, wird dein Avatar nicht mehr live auf der Karte angezeigt. Sinnvoll zum Beispiel, wenn du deinen Wohnort baust."
                            checked={!!privacy.data?.hideOnMap}
                            disabled={privacy.isLoading || privacy.isUpdating}
                            onChange={(v) => privacy.setHideOnMap(v)}
                        />
                    </SettingsSection>

                    {/* Future sections slot ── add more <SettingsSection> blocks here */}
                </div>
            </div>
        </div>
    );
}
