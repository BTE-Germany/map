import Image from "next/image";

import getUser from "@/actions/minecraft/user";
import { FloatingNavigationBar } from "@/components/common/NavigationBar";
import NavigationBar from "@/components/profile/NavigationBar";
import { getSession } from "@/lib/auth";

export default async function ProfileLayout({ children }: { children: React.ReactNode }) {
    const session = await getSession();

    if (!session) {
        return (
            <main className="container mx-auto px-4 py-24">
                <h1 className="text-3xl font-bold tracking-tight text-white">Nicht angemeldet</h1>
                <p className="mt-2 text-base text-neutral-400">Bitte melde dich an, um dein Profil zu sehen.</p>
            </main>
        );
    }

    const uuid = session.user.minecraft_uuid ?? "";
    const minecraftProfile = await getUser(uuid);
    const discordUsername = session.user.discord_username;
    const isPlus = session.user.realm_access?.roles.includes("plus");

    return (
        <div className="min-h-screen bg-background text-foreground">
            <FloatingNavigationBar collapsable={false} />
            <div className="container mx-auto px-4 pb-24 pt-6 sm:pt-10">
                <header className="flex items-center gap-4 sm:gap-5">
                    <Image
                        src={`https://minotar.net/helm/${uuid}`}
                        alt=""
                        className="size-16 shrink-0 rounded-xl bg-neutral-800 [image-rendering:pixelated] sm:size-20"
                        width={80}
                        height={80}
                    />
                    <div className="min-w-0">
                        <h1 className="break-words text-3xl font-bold tracking-tight text-white sm:text-4xl">
                            {minecraftProfile?.username ?? "Dein Profil"}
                        </h1>
                        {(discordUsername || isPlus) && (
                            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-neutral-400">
                                {discordUsername && <span className="break-all">@{discordUsername}</span>}
                                {isPlus && (
                                    <span className="rounded-md bg-amber-400/15 px-1.5 py-0.5 font-medium text-amber-300">Plus</span>
                                )}
                            </p>
                        )}
                    </div>
                </header>

                <NavigationBar />

                <main className="pt-10">{children}</main>
            </div>
        </div>
    );
}
