"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckIcon, CopyIcon, Loader2 } from "lucide-react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { checkMinecraftLinked } from "./actions";

const COMMAND = "/accountlink";

function CopyCommand() {
    const [copied, setCopied] = useState(false);

    async function copy() {
        try {
            await navigator.clipboard.writeText(COMMAND);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            toast.error("Kopieren nicht möglich. Bitte gib den Befehl von Hand ein.");
        }
    }

    return (
        <button
            type="button"
            onClick={copy}
            className="mt-2 inline-flex items-center gap-3 rounded-lg border border-white/[0.1] bg-white/[0.04] py-2 pl-3 pr-2.5 font-mono text-sm text-white transition-colors hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60"
        >
            {COMMAND}
            {copied ? <CheckIcon aria-hidden className="size-4 text-emerald-400" /> : <CopyIcon aria-hidden className="size-4 text-neutral-400" />}
            <span className="sr-only" aria-live="polite">{copied ? "Kopiert" : "Befehl kopieren"}</span>
        </button>
    );
}

export default function OnboardingPage() {
    const { update } = useSession();
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleDone = async () => {
        setLoading(true);
        setError(null);

        try {
            const result = await checkMinecraftLinked();
            if ("error" in result) {
                setError(result.error);
                setLoading(false);
                return;
            }

            await update();
            router.push("/profile");
        } catch {
            setError("Die Verknüpfung konnte nicht geprüft werden. Bitte versuche es erneut.");
            setLoading(false);
        }
    };

    return (
        <div className="grid grid-cols-1 items-center gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
            <div>
                <h1 className="text-3xl font-bold tracking-tight text-white text-balance sm:text-4xl">
                    Verknüpfe deinen Minecraft-Account
                </h1>
                <p className="mt-3 text-base text-neutral-400 text-pretty">
                    Dann zeigt dir dein Profil alle Regionen, die du für BTE Germany gebaut hast.
                </p>

                <ol className="mt-8 space-y-6">
                    <li className="flex gap-4">
                        <span aria-hidden className="w-4 shrink-0 text-base font-semibold tabular-nums text-neutral-400">1</span>
                        <p className="text-base text-neutral-200">Betritt in Minecraft den Server von BTE Germany.</p>
                    </li>
                    <li className="flex gap-4">
                        <span aria-hidden className="w-4 shrink-0 text-base font-semibold tabular-nums text-neutral-400">2</span>
                        <div>
                            <p className="text-base text-neutral-200">Gib im Chat diesen Befehl ein:</p>
                            <CopyCommand />
                        </div>
                    </li>
                    <li className="flex gap-4">
                        <span aria-hidden className="w-4 shrink-0 text-base font-semibold tabular-nums text-neutral-400">3</span>
                        <p className="text-base text-neutral-200">
                            Klicke im Chat auf den Link, bestätige die Verknüpfung und komm hierher zurück.
                        </p>
                    </li>
                </ol>

                <div className="mt-9">
                    <Button size="lg" onClick={handleDone} disabled={loading}>
                        {loading && <Loader2 className="animate-spin motion-reduce:animate-none" />}
                        {loading ? "Wird geprüft…" : "Verknüpfung prüfen"}
                    </Button>
                    <p role="alert" className="mt-3 max-w-md text-sm text-red-300 empty:hidden">
                        {error}
                    </p>
                </div>
            </div>

            <video
                src="/minecraft_linking.mp4"
                autoPlay
                muted
                loop
                playsInline
                controls
                aria-label="Bildschirmaufnahme: Account mit dem Befehl /accountlink verknüpfen"
                className="aspect-video w-full rounded-2xl border border-white/[0.07] bg-[#1b1b1b]"
            />
        </div>
    );
}
