"use client"

import { LogOut } from "lucide-react";
import { signOut } from "next-auth/react";
import { Button } from "../ui/button";

export default function LogoutButton() {
    return (
        <Button
            variant="ghost"
            size="sm"
            onClick={() => signOut({ callbackUrl: "/" })}
            className="mb-1.5 text-neutral-300"
            aria-label="Abmelden"
        >
            <LogOut aria-hidden />
            <span className="hidden sm:inline">Abmelden</span>
        </Button>
    );
}
