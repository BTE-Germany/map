import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { FloatingNavigationBar } from "@/components/common/NavigationBar";
import { PANEL } from "@/components/common/panel";

export function PageShell({ children }: { children: React.ReactNode }) {
    return (
        <div className="min-h-screen bg-background text-foreground">
            <FloatingNavigationBar collapsable={false} />
            <main className="container mx-auto space-y-14 px-4 pb-24 pt-6 sm:pt-10">{children}</main>
        </div>
    );
}

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
    return (
        <Link
            href={href}
            className="group -ml-1 inline-flex items-center gap-1.5 rounded-md px-1 py-1 text-sm text-neutral-400 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60"
        >
            <ArrowLeft aria-hidden className="size-4 transition-transform group-hover:-translate-x-0.5 motion-reduce:transform-none" />
            {children}
        </Link>
    );
}

export interface LedgerRow {
    label: string;
    detail?: React.ReactNode;
    value: React.ReactNode;
}

/**
 * Das wiederkehrende Bild von Stadt-, Builder-, Regions- und Profilseite: links
 * die Karte, rechts die wichtigsten Zahlen als Liste. Die Karte führt, die
 * Zahlen beschreiben, was auf ihr zu sehen ist.
 */
export function MapLedger({
    map,
    top,
    rows,
}: {
    map: React.ReactNode;
    /** Block über den Zahlen, z. B. der Baufortschritt. */
    top?: React.ReactNode;
    rows: LedgerRow[];
}) {
    return (
        <div className={`${PANEL} grid overflow-hidden lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]`}>
            <div className="relative h-72 bg-[#1b1b1b] sm:h-96 lg:h-auto lg:min-h-[28rem]">
                <div className="absolute inset-0">{map}</div>
            </div>
            <div className="flex flex-col border-t border-white/[0.06] lg:border-l lg:border-t-0">
                {top && <div className="border-b border-white/[0.06] px-5 py-5 sm:px-7 sm:py-6">{top}</div>}
                <dl className="flex flex-1 flex-col divide-y divide-white/[0.06]">
                    {rows.map((row) => (
                        <div key={row.label} className="flex flex-1 items-center justify-between gap-6 px-5 py-4 sm:px-7">
                            <dt className="min-w-0">
                                <span className="block text-sm font-medium text-neutral-200">{row.label}</span>
                                {row.detail && (
                                    <span className="mt-0.5 block text-sm text-neutral-400 text-pretty">{row.detail}</span>
                                )}
                            </dt>
                            <dd className="shrink-0 whitespace-nowrap text-2xl font-semibold tracking-tight tabular-nums text-white">
                                {row.value}
                            </dd>
                        </div>
                    ))}
                </dl>
            </div>
        </div>
    );
}

/** Schlüssel-Wert-Liste für Angaben zweiter Ordnung. */
export function DetailList({ rows }: { rows: Array<{ label: string; value: React.ReactNode }> }) {
    return (
        <dl className="divide-y divide-white/[0.05] text-sm">
            {rows.map((row) => (
                <div key={row.label} className="flex items-baseline justify-between gap-6 py-3 first:pt-0 last:pb-0">
                    <dt className="shrink-0 text-neutral-400">{row.label}</dt>
                    <dd className="min-w-0 break-words text-right font-medium text-neutral-100">{row.value}</dd>
                </div>
            ))}
        </dl>
    );
}
