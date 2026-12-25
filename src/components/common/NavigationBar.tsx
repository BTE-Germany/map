"use client"
import Link from "next/link";

import { SearchIcon } from "@/components/ui/search";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { usePathname } from "next/navigation";
import { LockIcon } from "@/components/ui/lock";
import { HomeIcon } from "@/components/ui/home";
import { useState } from "react";
import { motion } from "motion/react";
import { ChartColumnIncreasingIcon } from "@/components/ui/chart-column-increasing";
import { signIn, useSession } from "next-auth/react";
import { UserIcon } from "@/components/animate-ui/icons/user";
import { cn } from "@/lib/utils";
import { Shield } from "lucide-react";
import useSearchStore from "@/stores/SearchStore";

interface NavigationButtonProps {
    icon: React.ElementType;
    label: string;
    /** Ziel der Navigation; ohne Ziel löst der Knopf `onClick` aus. */
    pathname?: string;
    onClick?: () => void;
}

const NavigationButton = ({ label, icon: Icon, onClick, pathname }: NavigationButtonProps) => {
    const path = usePathname();
    const isActive = !!pathname && (pathname === "/" ? path === "/" : path.startsWith(pathname));
    const className = cn(
        "block cursor-pointer rounded-xl p-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400",
        isActive ? "bg-primary text-primary-foreground hover:bg-primary/90" : "text-neutral-200 hover:bg-white/[0.1] hover:text-white",
    );

    return (
        <Tooltip>
            <TooltipTrigger asChild>
                {pathname ? (
                    <Link href={pathname} aria-label={label} aria-current={isActive ? "page" : undefined} className={className}>
                        <Icon size={18} animateOnHover />
                    </Link>
                ) : (
                    <button type="button" aria-label={label} onClick={onClick} className={className}>
                        <Icon size={18} />
                    </button>
                )}
            </TooltipTrigger>
            <TooltipContent side="bottom">
                <p>{label}</p>
            </TooltipContent>
        </Tooltip>
    );
}

export function FloatingNavigationBar({ collapsable }: { collapsable?: boolean }) {

    const isCollapsible = collapsable ?? true;

    const [isCollapsed, setIsCollapsed] = useState(false);
    const { status, data } = useSession()
    const openSearch = useSearchStore((s) => s.setOpen)

    const HEADER_HEIGHT = 100;

    return (
        // The 100px-tall header band is mostly empty space around the pill.
        // Over the map that space has to stay transparent to gestures, so only
        // the pill and the collapse handle take pointer events.
        <motion.div className={cn(
            "top-0 right-0 flex justify-center items-center w-full z-50",
            {
                "absolute pointer-events-none": isCollapsible,
            }
        )} style={{ height: HEADER_HEIGHT }}
            initial={{ y: 0 }}
            animate={{ y: isCollapsed ? (-HEADER_HEIGHT + 10) : 0 }}
            transition={{ type: "spring", stiffness: 100, damping: 20 }}
        >
            <nav
                aria-label="Hauptnavigation"
                className={"pointer-events-auto z-50 m-8 mb-3 rounded-2xl border border-white/[0.09] bg-[#161616]/95 px-3 py-2 text-white shadow-lg shadow-black/30"}>
                <div className={"flex items-center gap-1.5 sm:gap-2"}>
                    <img src="https://cdn.bte-germany.de/general/logos/Logo.png" alt="BTE Germany"
                        className={"mx-2 w-7 sm:mr-3"} />

                    <NavigationButton icon={HomeIcon} label={"Karte"} pathname={"/"} />
                    <NavigationButton icon={ChartColumnIncreasingIcon} label={"Statistiken"} pathname={"/stats"} />

                    <NavigationButton icon={SearchIcon} label={"Suchen"} onClick={() => openSearch(true)} />
                    {
                        status === "unauthenticated" && <NavigationButton icon={LockIcon} label={"Anmelden"} onClick={async () => {
                            await signIn("keycloak", { callbackUrl: "/profile" })
                        }} />
                    }
                    {
                        status === "authenticated" && <NavigationButton icon={UserIcon} label={"Dein Profil"} pathname={"/profile"} />
                    }
                    {
                        status === "authenticated" && data?.user?.realm_access?.roles?.includes("admin") &&
                        <NavigationButton icon={Shield} label={"Admin"} pathname={"/admin"} />
                    }
                </div>
            </nav>
            {
                isCollapsible &&
                // Der sichtbare Griff ist nur 6px hoch, die Klickfläche größer.
                <button
                    type="button"
                    aria-label={isCollapsed ? "Navigation einblenden" : "Navigation ausblenden"}
                    aria-expanded={!isCollapsed}
                    onClick={() => setIsCollapsed((c) => !c)}
                    className="group pointer-events-auto absolute -bottom-3 left-1/2 z-40 -translate-x-1/2 cursor-pointer rounded-full p-3 focus-visible:outline-none"
                >
                    <span className="block h-1.5 w-8 rounded-full bg-white/80 shadow shadow-black/50 transition-colors group-hover:bg-white group-focus-visible:ring-2 group-focus-visible:ring-sky-400" />
                </button>
            }
        </motion.div>
    )
}
