import Link from "next/link";

export interface TeamMember {
    uuid: string;
    username: string;
    avatar: string;
}

/**
 * Alle Beteiligten einer Region, namentlich und einzeln verlinkt. Ein
 * überlappender Avatar-Stapel würde Namen erst beim Hovern zeigen, und den gibt
 * es auf Touch-Geräten nicht.
 *
 * `prefetch` bleibt aus: die Profilseite aggregiert alle Regionen einer Person,
 * das lohnt sich nicht auf Verdacht für jedes Teammitglied.
 */
export function TeamMemberLink({ member, creator = false }: { member: TeamMember; creator?: boolean }) {
    return (
        <Link
            href={`/builder/${member.uuid}`}
            prefetch={false}
            className="group -mx-2 flex min-w-0 items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60"
        >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={member.avatar} alt="" className="size-8 shrink-0 rounded-md bg-neutral-800" />
            <span className="min-w-0 truncate text-sm font-medium text-neutral-100 transition-colors group-hover:text-sky-300">
                {member.username}
            </span>
            {creator && <span className="ml-auto shrink-0 text-sm text-neutral-400">Erstellt</span>}
        </Link>
    );
}

export default function BuilderTeam({ owner, builders }: { owner: TeamMember; builders: TeamMember[] }) {
    return (
        <ul className="space-y-0.5">
            <li>
                <TeamMemberLink member={owner} creator />
            </li>
            {builders
                .filter((member) => member.uuid !== owner.uuid)
                .map((member) => (
                    <li key={member.uuid}>
                        <TeamMemberLink member={member} />
                    </li>
                ))}
        </ul>
    );
}
