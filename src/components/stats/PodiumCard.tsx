"use client";

import { useMcUser } from "@/dataHooks/minecraft/useMcUser";
import { Crown } from "lucide-react";
import Link from "next/link";
import type { PlayerScore } from "@/lib/scoring";
import { formatRegionCount } from "./stateMetrics";

type Rank = 1 | 2 | 3;

/** Gold, Silber, Bronze — die einzigen Stellen der Seite mit eigener Rangfarbe. */
const RANK_STYLES: Record<Rank, {
    height: string;
    avatar: string;
    ring: string;
    base: string;
    medal: string;
}> = {
    1: {
        height: "h-36 sm:h-48",
        avatar: "size-16 sm:size-20",
        ring: "ring-amber-300/60",
        base: "from-amber-400/[0.14] to-amber-400/[0.02] border-amber-300/20",
        medal: "bg-amber-300 text-amber-950",
    },
    2: {
        height: "h-28 sm:h-36",
        avatar: "size-14 sm:size-16",
        ring: "ring-neutral-300/50",
        base: "from-neutral-200/[0.1] to-neutral-200/[0.02] border-neutral-200/15",
        medal: "bg-neutral-300 text-neutral-900",
    },
    3: {
        height: "h-24 sm:h-32",
        avatar: "size-14 sm:size-16",
        ring: "ring-orange-400/50",
        base: "from-orange-400/[0.1] to-orange-400/[0.02] border-orange-300/15",
        medal: "bg-orange-400 text-orange-950",
    },
};

export default function PodiumCard({
    player,
    rank,
    value,
    valueLabel,
}: {
    player: PlayerScore;
    rank: Rank;
    value: string;
    valueLabel: string;
}) {
    const { data: mc } = useMcUser(player.uuid);
    const style = RANK_STYLES[rank];

    const username = mc?.username ?? player.uuid.slice(0, 8);
    const avatar = mc?.avatar ?? `https://minotar.net/helm/${player.uuid}`;

    return (
        <Link
            href={`/builder/${player.uuid}`}
            prefetch={false}
            aria-label={`Platz ${rank}: ${username}, ${value} ${valueLabel}. Builderprofil öffnen`}
            className="group flex min-w-0 flex-col items-center rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60"
        >
            <div className="relative flex w-full flex-col items-center">
                {rank === 1 && <Crown aria-hidden className="mb-1.5 size-5 text-amber-300 sm:size-6" />}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src={avatar}
                    alt=""
                    className={`${style.avatar} rounded-xl bg-neutral-900 ring-2 ${style.ring} [image-rendering:pixelated]`}
                />
                <p className="mt-2.5 w-full max-w-[10rem] truncate text-center text-xs font-semibold text-white transition-colors group-hover:text-sky-300 sm:text-sm">
                    {username}
                </p>
                <p className="mt-0.5 whitespace-nowrap text-[11px] text-neutral-400 sm:text-xs">
                    {formatRegionCount(player.regionCount)}
                </p>
            </div>

            <div
                className={`mt-3 flex w-full ${style.height} flex-col items-center justify-center rounded-t-xl border border-b-0 bg-gradient-to-b px-1.5 transition-transform duration-200 ease-out group-hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0 sm:px-4 ${style.base}`}
            >
                <span className={`mb-2 flex size-7 items-center justify-center rounded-full text-sm font-bold tabular-nums sm:mb-3 sm:size-8 ${style.medal}`}>
                    {rank}
                </span>
                <p
                    title={value}
                    className="max-w-full truncate whitespace-nowrap text-sm font-bold leading-none tracking-tight tabular-nums text-white min-[380px]:text-base sm:text-2xl"
                >
                    {value}
                </p>
                <p className="mt-1.5 text-[11px] text-neutral-300 sm:text-xs">{valueLabel}</p>
            </div>
        </Link>
    );
}
