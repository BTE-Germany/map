'use client'

import Link from "next/link";

import EmptyPlot from "@/components/common/EmptyPlot";
import { Button } from "@/components/ui/button";

export default function Error({
    error,
    reset,
}: {
    error: Error & { digest?: string }
    reset: () => void
}) {
    return (
        <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-16 text-center">
            <EmptyPlot className="w-full max-w-md" />
            <h1 className="mt-10 text-3xl font-bold tracking-tight text-white text-balance sm:text-4xl">
                Da ist etwas eingestürzt
            </h1>
            <p className="mt-3 max-w-md text-base text-neutral-400 text-pretty">
                Beim Laden dieser Seite ist ein Fehler aufgetreten. Das Kompetenzteam arbeitet bereits an einer Lösung.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-2">
                <Button onClick={() => reset()}>Erneut versuchen</Button>
                <Button asChild variant="outline">
                    <Link href="/">Zur Karte</Link>
                </Button>
            </div>
            {(error.message || error.digest) && (
                <details className="mt-10 w-full max-w-md text-left text-sm text-neutral-400">
                    <summary className="mx-auto w-fit cursor-pointer rounded-sm transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60">
                        Technische Details
                    </summary>
                    <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-words rounded-lg border border-white/[0.07] bg-white/[0.03] p-3 text-xs text-neutral-300">
                        {error.message}
                        {error.digest && `\nFehlercode: ${error.digest}`}
                    </pre>
                </details>
            )}
        </main>
    );
}
