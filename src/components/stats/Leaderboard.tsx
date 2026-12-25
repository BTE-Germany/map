"use client";

import { useMemo, useState } from "react";
import type { PlayerScore } from "@/lib/scoring";
import ExtendedRankingTable, { COLUMNS, type SortKey } from "./ExtendedRankingTable";
import PodiumCard from "./PodiumCard";
import SectionHeading from "@/components/common/SectionHeading";
import SegmentedControl from "@/components/common/SegmentedControl";

/**
 * Rangliste: Podest für die ersten drei, darunter die vollständige Wertung.
 * Eine Kennzahl steuert beides, damit Platz 1 oben und in der Tabelle
 * dieselbe Person ist.
 */
export default function Leaderboard({ players }: { players: PlayerScore[] }) {
    const [sortKey, setSortKey] = useState<SortKey>("points");
    const column = COLUMNS.find((c) => c.key === sortKey)!;

    const podium = useMemo(
        () =>
            players
                .filter((p) => column.getValue(p) > 0)
                .sort((a, b) => column.getValue(b) - column.getValue(a))
                .slice(0, 3),
        [players, column],
    );

    // Reihenfolge auf dem Podest: 2 – 1 – 3.
    const slots = [
        { player: podium[1], rank: 2 as const, offset: "pt-8 sm:pt-10" },
        { player: podium[0], rank: 1 as const, offset: "" },
        { player: podium[2], rank: 3 as const, offset: "pt-12 sm:pt-14" },
    ];

    return (
        <section aria-labelledby="rangliste" className="space-y-4">
            <SectionHeading
                id="rangliste"
                title="Rangliste"
                description="Punkte, Fläche und Gebäude werden gleichmäßig auf alle Builder einer Region verteilt."
                actions={
                    <SegmentedControl
                        label="Rangliste sortieren nach"
                        value={sortKey}
                        onChange={setSortKey}
                        options={COLUMNS.map((c) => ({ key: c.key, label: c.label, icon: c.icon }))}
                    />
                }
            />

            <div className="overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.015]">
                {podium.length > 0 ? (
                    <div className="border-b border-white/[0.05] bg-gradient-to-b from-amber-400/[0.05] to-transparent px-3 pb-6 pt-8 sm:px-6">
                        <ol className="mx-auto grid max-w-3xl grid-cols-3 items-end gap-2 sm:gap-4 md:gap-6">
                            {slots.map(({ player, rank, offset }) => (
                                <li key={rank} className={offset}>
                                    {player ? (
                                        <PodiumCard
                                            player={player}
                                            rank={rank}
                                            value={column.format(column.getValue(player))}
                                            valueLabel={column.label}
                                        />
                                    ) : null}
                                </li>
                            ))}
                        </ol>
                    </div>
                ) : (
                    <p className="border-b border-white/[0.05] px-6 py-12 text-center text-sm text-neutral-400">
                        Noch niemand hat in dieser Wertung Punkte gesammelt.
                    </p>
                )}

                <ExtendedRankingTable players={players} sortKey={sortKey} onSortKeyChange={setSortKey} />
            </div>
        </section>
    );
}
