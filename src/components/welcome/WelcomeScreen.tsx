"use client";

import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"

import { Button } from "@/components/ui/button";
import React, { useEffect } from "react";
import { RegionSwatch } from "@/components/region/RegionStatus";
import type { RegionColorKey } from "@/lib/regionColors";

const LEGEND: { key: RegionColorKey; title: string; description: string }[] = [
    { key: "finished", title: "Fertig", description: "Vollständig gebaut." },
    { key: "inProgress", title: "Im Bau", description: "Hier wird aktuell noch gebaut." },
    { key: "plot", title: "Plot", description: "Für Plots vorgesehen und noch nicht vollständig gebaut." },
    { key: "event", title: "Event", description: "Bei einem Bauevent entstanden und vollständig gebaut." },
];

export default function WelcomeScreen() {

    const [open, setOpen] = React.useState(false);

    useEffect(() => {
        const hasSeenWelcomeScreen = localStorage.getItem("hasSeenWelcomeScreen");
        if (!hasSeenWelcomeScreen) {
            setOpen(true);
            localStorage.setItem("hasSeenWelcomeScreen", "true");
        }
    }, []);

    return (
        <>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle className="text-xl text-balance">Willkommen auf der BTE Germany Map</DialogTitle>
                        <DialogDescription className="text-sm leading-relaxed text-neutral-300">
                            Hier siehst du alle Regionen, die auf unserem Server gebaut werden. Klicke eine an, um mehr
                            über sie und ihre Builder zu erfahren.
                        </DialogDescription>
                    </DialogHeader>
                    <dl className="divide-y divide-white/[0.07] border-y border-white/[0.07]">
                        {LEGEND.map((entry) => (
                            <div key={entry.key} className="flex items-start gap-4 py-3.5">
                                <RegionSwatch colorKey={entry.key} className="mt-0.5 size-9 rounded-md border-2" />
                                <div className="min-w-0 text-sm">
                                    <dt className="font-medium text-white">{entry.title}</dt>
                                    <dd className="mt-0.5 text-neutral-400">{entry.description}</dd>
                                </div>
                            </div>
                        ))}
                    </dl>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button>Karte ansehen</Button>
                        </DialogClose>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    )
}