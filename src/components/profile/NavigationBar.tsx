"use client"

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import LogoutButton from "./LogoutButton";

const NAV_ITEMS = [
    { label: "Übersicht", href: "/profile" },
    { label: "Regionen", href: "/profile/regions" },
    { label: "Einstellungen", href: "/profile/settings" },
];

export default function NavigationBar() {
    const pathname = usePathname();

    return (
        <div className="mt-8 flex items-center justify-between gap-3 border-b border-white/[0.08]">
            <nav aria-label="Profil" className="scrollbar-none -mb-px flex min-w-0 gap-1 overflow-x-auto sm:gap-2">
                {NAV_ITEMS.map((item) => {
                    const isActive = pathname === item.href;
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            aria-current={isActive ? "page" : undefined}
                            className={cn(
                                "whitespace-nowrap border-b-2 px-2.5 pb-3 pt-2 text-sm font-medium transition-colors focus-visible:rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-400/60 sm:px-3",
                                isActive
                                    ? "border-white text-white"
                                    : "border-transparent text-neutral-400 hover:border-white/20 hover:text-neutral-100",
                            )}
                        >
                            {item.label}
                        </Link>
                    );
                })}
            </nav>
            <LogoutButton />
        </div>
    );
}
