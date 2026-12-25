import Link from "next/link";

import EmptyPlot from "@/components/common/EmptyPlot";
import { Button } from "@/components/ui/button";

export default function NotFound() {
    return (
        <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-16 text-center">
            <EmptyPlot className="w-full max-w-md" />
            <h1 className="mt-10 text-3xl font-bold tracking-tight text-white text-balance sm:text-4xl">
                Hier ist noch nichts gebaut
            </h1>
            <p className="mt-3 max-w-md text-base text-neutral-400 text-pretty">
                Diese Seite gibt es nicht (Fehler 404). Vielleicht wurde die Region gelöscht oder der Link ist
                unvollständig. Das Kompetenzteam arbeitet bereits an einer Lösung.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-2">
                <Button asChild>
                    <Link href="/">Zur Karte</Link>
                </Button>
                <Button asChild variant="outline">
                    <Link href="/stats">Statistiken ansehen</Link>
                </Button>
            </div>
        </main>
    );
}
